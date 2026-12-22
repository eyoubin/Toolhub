"use client";

import * as React from "react";
import {
  Bookmark,
  Copy,
  Download,
  Feather,
  Info,
  LoaderCircle,
  RefreshCw,
  Share2,
  Square,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { copyTextToClipboard } from "@/lib/clipboard";
import {
  complianceOf,
  countText,
  type Compliance,
  type ConstraintType,
  type TextCounts,
} from "../engine/count";
import {
  GOODWORDS_LANGUAGES,
  goodwordsLanguageName,
} from "../engine/languages";
import { TEXT_FORMATS, TOPIC_IDEAS, textFormatById } from "../engine/formats";
import { loadSetting, saveSetting } from "@/lib/storage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "cn";

const STORAGE_KEY = "toolhub.goodwords.v1";
const HISTORY_KEY = "toolhub.goodwords.history.v1";

const PRESETS: Record<ConstraintType, number[]> = {
  chars: [280, 500, 1000, 2000],
  words: [50, 100, 250, 500],
  sentences: [3, 5, 10, 15],
  lines: [5, 10, 25, 50],
};

const SLIDER_BOUNDS: Record<ConstraintType, { min: number; max: number; step: number; def: number }> = {
  chars: { min: 100, max: 3000, step: 10, def: 500 },
  words: { min: 10, max: 800, step: 5, def: 100 },
  sentences: { min: 1, max: 25, step: 1, def: 5 },
  lines: { min: 1, max: 40, step: 1, def: 10 },
};

const CONSTRAINT_LABEL: Record<ConstraintType, string> = {
  chars: "Characters",
  words: "Words",
  sentences: "Sentences",
  lines: "Lines",
};

const TTS_LOCALES: Record<string, string> = {
  en: "en-US", da: "da-DK", sv: "sv-SE", no: "nb-NO", fi: "fi-FI", de: "de-DE",
  fr: "fr-FR", es: "es-ES", it: "it-IT", pt: "pt-PT", nl: "nl-NL", pl: "pl-PL",
  cs: "cs-CZ", ro: "ro-RO", el: "el-GR", tr: "tr-TR", ru: "ru-RU", uk: "uk-UA",
  ar: "ar-SA", he: "he-IL", hi: "hi-IN", th: "th-TH", vi: "vi-VN", id: "id-ID",
  ja: "ja-JP", ko: "ko-KR", "zh-CN": "zh-CN", "zh-TW": "zh-TW",
};

interface GenerateResponse {
  text?: string;
  compliant?: boolean;
  attempts?: number;
  model?: string;
  ms?: number;
  error?: string;
  setup?: boolean;
}

interface HistoryItem {
  text: string;
  language: string;
  type: ConstraintType;
  target: number;
  format: string;
  at: number;
}

const COMPLIANCE_BADGE: Record<Compliance, { label: string; className: string }> = {
  exact: { label: "100% Match", className: "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
  close: { label: "Close Match", className: "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  off: { label: "Off Target", className: "border-destructive/50 bg-destructive/10 text-destructive" },
};

const STAT_CARDS: { key: keyof TextCounts; label: string; type: ConstraintType }[] = [
  { key: "chars", label: "Characters", type: "chars" },
  { key: "words", label: "Words", type: "words" },
  { key: "sentences", label: "Sentences", type: "sentences" },
  { key: "lines", label: "Lines", type: "lines" },
];

export default function GoodWordsTool() {
  const [initial] = React.useState(() =>
    loadSetting<{
      language?: string;
      type?: ConstraintType;
      target?: number;
      topic?: string;
      format?: string;
      fontSize?: number;
    }>(STORAGE_KEY, {}),
  );
  const [language, setLanguage] = React.useState(initial.language ?? "en");
  const [type, setType] = React.useState<ConstraintType>(
    initial.type && ["chars", "words", "sentences", "lines"].includes(initial.type)
      ? initial.type
      : "words",
  );
  const [format, setFormat] = React.useState(
    textFormatById(initial.format ?? "") ? (initial.format as string) : "paragraph",
  );
  const [target, setTarget] = React.useState(String(initial.target ?? 100));
  const [topic, setTopic] = React.useState(initial.topic ?? "");
  const [fontSize, setFontSize] = React.useState(initial.fontSize ?? 17);

  const [text, setText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [setupNeeded, setSetupNeeded] = React.useState(false);
  const [meta, setMeta] = React.useState("");
  const [announce, setAnnounce] = React.useState("");
  const [speaking, setSpeaking] = React.useState(false);
  const [history, setHistory] = React.useState<HistoryItem[]>(() =>
    loadSetting<HistoryItem[]>(HISTORY_KEY, []),
  );

  React.useEffect(() => {
    saveSetting(STORAGE_KEY, {
      language, type, target: Number(target) || 100, topic, format, fontSize,
    });
  }, [language, type, target, topic, format, fontSize]);

  React.useEffect(() => {
    return () => {
      if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    };
  }, []);

  const numericTarget = Math.max(1, Number(target) || 0);
  const counts = React.useMemo(() => countText(text), [text]);
  const verdict = complianceOf(
    counts[type === "chars" ? "chars" : type],
    numericTarget,
    type,
  );
  const badge = COMPLIANCE_BADGE[verdict];
  const bounds = SLIDER_BOUNDS[type];
  const activeFormat = textFormatById(format);

  // Snap target into bounds when the constraint type changes.
  function switchType(next: ConstraintType) {
    setType(next);
    const value = Number(target) || 0;
    const b = SLIDER_BOUNDS[next];
    if (value < b.min || value > b.max) setTarget(String(b.def));
  }

  async function generate(variationOf?: string) {
    if (busy || numericTarget < 1) return;
    setBusy(true);
    setError(null);
    setSetupNeeded(false);
    setAnnounce(variationOf ? "Generating a fresh variation" : "Generating positive text");
    try {
      const res = await fetch("/api/tools/goodwords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, type, target: numericTarget, topic, format, variationOf }),
      });
      const data = (await res.json()) as GenerateResponse;
      if (!res.ok || !data.text) {
        if (data.setup) setSetupNeeded(true);
        throw new Error(data.error ?? `Generation failed (${res.status})`);
      }
      setText(data.text);
      setMeta(
        `${data.model ?? "gemini"} · ${data.attempts ?? 1} attempt(s) · ${(data.ms ?? 0) / 1000}s`,
      );
      setAnnounce("Generation finished");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      setAnnounce("Generation failed");
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  function toggleSpeak() {
    if (typeof speechSynthesis === "undefined") {
      toast.error("Speech synthesis is not available in this browser");
      return;
    }
    if (speaking) {
      speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = TTS_LOCALES[language] ?? language;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    speechSynthesis.speak(utterance);
    setSpeaking(true);
  }

  function saveToHistory() {
    if (!text.trim()) return;
    const item: HistoryItem = {
      text, language, type, target: numericTarget, format, at: Date.now(),
    };
    const next = [item, ...history].slice(0, 10);
    setHistory(next);
    saveSetting(HISTORY_KEY, next);
    toast.success("Saved to history (last 10 kept)");
  }

  async function share() {
    if (!text.trim()) return;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "GoodWords", text });
        return;
      } catch {
        return; // user dismissed the share sheet
      }
    }
    await copyTextToClipboard(text);
    toast.success("Copied — native sharing not supported in this browser");
  }

  function downloadTxt() {
    if (!text.trim()) return;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `goodwords-${language}-${type}${numericTarget}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Saved as .txt");
  }

  function restore(item: HistoryItem) {
    setText(item.text);
    setLanguage(item.language);
    setType(item.type);
    setTarget(String(item.target));
    setFormat(item.format);
  }

  const toolbar = (
    <div className="flex flex-wrap items-center gap-1.5">
      <CopyButtonInline text={text} />
      <Button variant="outline" size="sm" onClick={toggleSpeak} disabled={!text.trim()}>
        {speaking ? <Square aria-hidden /> : <Volume2 aria-hidden />}
        {speaking ? "Stop" : "Listen"}
      </Button>
      <Button variant="outline" size="sm" onClick={saveToHistory} disabled={!text.trim()}>
        <Bookmark aria-hidden /> Save
      </Button>
      <Button variant="outline" size="sm" onClick={share} disabled={!text.trim()}>
        <Share2 aria-hidden /> Share
      </Button>
      <Button variant="outline" size="sm" onClick={downloadTxt} disabled={!text.trim()}>
        <Download aria-hidden /> TXT
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => generate(text.trim() ? text : undefined)}
        disabled={busy || !text.trim()}
        className="border-amber-500/50 text-amber-700 hover:bg-amber-500/10 dark:text-amber-400"
      >
        <RefreshCw aria-hidden /> Variation
      </Button>
    </div>
  );

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        Generation uses Google Gemini through this site&apos;s server — your
        topic is sent to the provider when you press Generate. Every result is
        recounted server-side (with automatic retries) before you see it.
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Settings */}
        <div className="space-y-4">
          <div className="rounded-xl border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Feather className="size-4 text-link" aria-hidden />
                Target Language
              </p>
              <span className="text-[10px] text-muted-foreground">
                {GOODWORDS_LANGUAGES.length} languages supported
              </span>
            </div>
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {GOODWORDS_LANGUAGES.map((l) => (
                    <SelectItem key={l.code} value={l.code}>
                      {l.name} ({l.native})
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <p className="mb-2 mt-5 text-sm font-medium">Content Format</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TEXT_FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFormat(f.id)}
                  aria-pressed={format === f.id}
                  className={cn(
                    "rounded-lg border p-2.5 text-left transition-colors",
                    format === f.id
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "hover:bg-accent",
                  )}
                >
                  <p className="text-xs font-semibold leading-tight">{f.label}</p>
                  <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-muted-foreground">
                    {f.desc}
                  </p>
                </button>
              ))}
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-medium">Output Length Constraint</p>
                <span className="rounded border bg-muted/50 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  Configured by {CONSTRAINT_LABEL[type]}
                </span>
              </div>
              <div className="mb-3 flex gap-1 rounded-lg border bg-muted/40 p-1">
                {(["chars", "words", "sentences", "lines"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => switchType(t)}
                    aria-pressed={type === t}
                    className={cn(
                      "flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                      type === t
                        ? "bg-background shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {CONSTRAINT_LABEL[t]}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={bounds.min}
                  max={bounds.max}
                  step={bounds.step}
                  value={numericTarget}
                  onChange={(e) => setTarget(e.target.value)}
                  aria-label={`Target ${CONSTRAINT_LABEL[type].toLowerCase()}`}
                  className="h-1.5 flex-1 cursor-pointer accent-primary"
                />
                <Input
                  value={target}
                  onChange={(e) => setTarget(e.target.value.replace(/[^0-9]/g, ""))}
                  className="h-8 w-20 font-mono text-xs"
                  inputMode="numeric"
                  aria-label={`Target ${CONSTRAINT_LABEL[type].toLowerCase()} number`}
                />
                <span className="text-xs text-muted-foreground">{type}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {PRESETS[type].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTarget(String(preset))}
                    className={cn(
                      "rounded border px-1.5 py-0.5 font-mono text-[10px] transition-colors",
                      Number(target) === preset
                        ? "border-primary bg-primary/10 text-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground",
                    )}
                  >
                    {preset} {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <Label htmlFor="gw-topic" className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Topic or core subject (optional)
              </Label>
              <Textarea
                id="gw-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Self-care and inner peace"
                className="mt-1.5 min-h-16 resize-none text-xs"
              />
              <div className="mt-2 flex flex-wrap gap-1">
                <span className="text-[10px] text-muted-foreground">Ideas:</span>
                {TOPIC_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setTopic(idea)}
                    className="rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    + {idea}
                  </button>
                ))}
              </div>
            </div>

            <Button onClick={() => generate()} disabled={busy || numericTarget < 1} className="mt-4 w-full">
              {busy ? (
                <LoaderCircle className="animate-spin" aria-hidden />
              ) : (
                <Feather aria-hidden />
              )}
              {busy ? "Generating…" : `Generate ${activeFormat?.label ?? "text"}`}
            </Button>

            {setupNeeded ? (
              <p className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive">
                The server has no LLM key yet. Add{" "}
                <code className="font-mono">GEMINI_API_KEY</code> (or{" "}
                <code className="font-mono">GOOGLE_API_KEY</code>) to{" "}
                <code className="font-mono">.env.local</code> and restart — then
                this tool goes live.
              </p>
            ) : null}
            {error && !setupNeeded ? (
              <p role="alert" className="mt-3 text-xs text-destructive">{error}</p>
            ) : null}
          </div>
        </div>

        {/* Output */}
        <div className="flex h-full flex-col rounded-xl border bg-card">
          <div className="border-b px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-heading text-lg font-semibold italic tracking-tight">
                  {activeFormat?.label ?? "Generated text"}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {goodwordsLanguageName(language)} · {activeFormat?.label.toLowerCase()} · Goal: {numericTarget} {type}
                </p>
              </div>
              {text.trim() ? (
                <span className={cn("shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide", badge.className)}>
                  {badge.label}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
            {toolbar}
            <div className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
              <span>Size:</span>
              {[16, 17, 18].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setFontSize(size)}
                  aria-pressed={fontSize === size}
                  className={cn(
                    "rounded border px-1.5 py-0.5 font-mono transition-colors",
                    fontSize === size
                      ? "border-amber-500/60 bg-amber-500/10 text-foreground"
                      : "hover:bg-accent",
                  )}
                >
                  {size}px
                </button>
              ))}
            </div>
          </div>

          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Configure the constraints and press Generate — the positive text appears here with live stats below."
            style={{ fontSize: `${fontSize}px` }}
            className="min-h-64 flex-1 resize-none border-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
          />

          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-2 border-t p-3 sm:grid-cols-4">
            {STAT_CARDS.map((card) => (
              <div
                key={card.key}
                className={cn(
                  "rounded-lg border px-3 py-2",
                  type === card.type ? "border-primary/50 bg-primary/5" : "bg-muted/30",
                )}
              >
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {card.label}
                </p>
                <p className="font-mono text-lg font-semibold tabular-nums">
                  {counts[card.key].toLocaleString("en-US")}
                </p>
                {type === card.type ? (
                  <p className={cn("text-[10px] font-medium", COMPLIANCE_BADGE[verdict].className)}>
                    {badge.label}
                  </p>
                ) : null}
              </div>
            ))}
          </div>

          <div className="border-t p-3">
            {toolbar}
            {meta ? <p className="mt-2 text-[10px] text-muted-foreground">{meta}</p> : null}
          </div>

          {/* History */}
          {history.length > 0 ? (
            <div className="border-t px-4 py-3">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Saved ({history.length}/10) — click to restore
              </p>
              <div className="space-y-1">
                {history.map((item) => (
                  <button
                    key={item.at}
                    type="button"
                    onClick={() => restore(item)}
                    className="block w-full truncate rounded border bg-muted/30 px-2 py-1 text-left text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    title={item.text}
                  >
                    {goodwordsLanguageName(item.language)} · {item.target} {item.type} ·{" "}
                    {item.text.slice(0, 60)}…
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function CopyButtonInline({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <Button
      size="sm"
      onClick={async () => {
        if (!text.trim()) return;
        const ok = await copyTextToClipboard(text);
        if (ok) {
          setCopied(true);
          toast.success("Copied to clipboard");
          setTimeout(() => setCopied(false), 1500);
        } else {
          toast.error("Copy failed — select the text manually and press Ctrl+C");
        }
      }}
      disabled={!text.trim()}
    >
      {copied ? "✓" : <Copy aria-hidden />}
      {copied ? "Copied" : "Copy Text"}
    </Button>
  );
}
