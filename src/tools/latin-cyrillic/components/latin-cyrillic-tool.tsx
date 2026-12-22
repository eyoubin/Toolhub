"use client";

import * as React from "react";
import {
  ArrowLeftRight,
  Eraser,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { standards, DEFAULT_STANDARD_ID, getStandard } from "../data/standards";
import type { Direction } from "../engine/types";
import type { ConvertResult } from "../engine/transliterator";
import type { AnalysisResult } from "../engine/detector";
import type { NormalizeStrategy } from "../engine/normalizer";
import type { HomoglyphScope } from "../engine/homoglyphs";
import type {
  ConvertPayload,
  GeneratePayload,
  NormalizePayload,
  TwinsPayload,
} from "../engine/protocol";
import { useConverter } from "@/lib/use-converter";
import { loadSetting, saveSetting } from "@/lib/storage";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { FileDropZone } from "@/components/shared/file-drop-zone";
import { ModeBar, MODES, type ToolMode } from "./mode-bar";
import { AnalysisPanel } from "./analysis-panel";
import { VirtualKeyboard } from "./virtual-keyboard";
import { ScriptHighlightedText } from "./script-highlight";

interface PersistedSettings {
  mode: ToolMode;
  direction: Direction;
  standardId: string;
  scope: HomoglyphScope;
  strategy: NormalizeStrategy;
  ratio: string;
  preserveExcluded: boolean;
  htmlMode: boolean;
}

const STORAGE_KEY = "toolhub.latin-cyrillic.v1";

const RATIO_OPTIONS = ["0.1", "0.25", "0.5", "0.75", "1"] as const;
const MAX_HTML_CHARS = 3_000_000;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function LatinCyrillicTool() {
  const { run, workerState } = useConverter();

  // Settings load lazily at first client render — the tool is client-only
  // (ssr:false via latin-cyrillic-root), so localStorage is safe to read here.
  const [initial] = React.useState(() =>
    loadSetting<Partial<PersistedSettings>>(STORAGE_KEY, {}),
  );
  const [mode, setMode] = React.useState<ToolMode>(
    MODES.some((m) => m.id === initial.mode) ? (initial.mode as ToolMode) : "convert",
  );
  const [direction, setDirection] = React.useState<Direction>(
    initial.direction === "cyrillic-to-latin"
      ? "cyrillic-to-latin"
      : "latin-to-cyrillic",
  );
  const [standardId, setStandardId] = React.useState(
    standards.some((s) => s.meta.id === initial.standardId)
      ? (initial.standardId as string)
      : DEFAULT_STANDARD_ID,
  );
  const [scope, setScope] = React.useState<HomoglyphScope>(
    initial.scope === "extended" ? "extended" : "strict",
  );
  const [strategy, setStrategy] = React.useState<NormalizeStrategy>(
    initial.strategy === "force-cyrillic" || initial.strategy === "force-latin"
      ? initial.strategy
      : "auto",
  );
  const [ratio, setRatio] = React.useState(
    (RATIO_OPTIONS as readonly string[]).includes(initial.ratio ?? "")
      ? (initial.ratio as string)
      : "0.5",
  );
  const [preserveExcluded, setPreserveExcluded] = React.useState(
    initial.preserveExcluded ?? true,
  );
  const [htmlMode, setHtmlMode] = React.useState(initial.htmlMode ?? false);

  const [input, setInput] = React.useState("");
  const [output, setOutput] = React.useState("");
  const [analysis, setAnalysis] = React.useState<AnalysisResult | null>(null);
  const [ambiguityCount, setAmbiguityCount] = React.useState(0);
  const [highlightOpen, setHighlightOpen] = React.useState(false);
  const [error, setError] = React.useState<{ message: string; findings?: string[] } | null>(null);
  const [meta, setMeta] = React.useState<{ ms: number; note: string } | null>(null);
  const [announce, setAnnounce] = React.useState("");

  const inputRef = React.useRef<HTMLTextAreaElement | null>(null);

  React.useEffect(() => {
    saveSetting<PersistedSettings>(STORAGE_KEY, {
      mode, direction, standardId, scope, strategy, ratio, preserveExcluded, htmlMode,
    });
  }, [mode, direction, standardId, scope, strategy, ratio, preserveExcluded, htmlMode]);

  // The operation pipeline, debounced while typing. An epoch counter
  // discards results from superseded runs (typing outpaces the worker).
  const epochRef = React.useRef(0);
  React.useEffect(() => {
    const timer = setTimeout(() => {
      const epoch = ++epochRef.current;
      const stale = () => epochRef.current !== epoch;
      if (mode !== "analyze" && !input) {
        setOutput("");
        setMeta(null);
        setError(null);
        setAnalysis(null);
        return;
      }
      (async () => {
        setError(null);

        // HTML mode converts text nodes only, on the main thread
        // (DOMParser is unavailable inside Web Workers).
        if (htmlMode) {
          if (input.length > MAX_HTML_CHARS) {
            setError({
              message: `HTML input is too large (max ${Math.round(MAX_HTML_CHARS / 1_000_000)} MB).`,
            });
            setOutput("");
            setMeta(null);
            return;
          }
          const started = performance.now();
          try {
            const engine = await import("@/tools/latin-cyrillic/engine");
            const { applyToHtmlTextNodes, extractHtmlText } = await import("@/lib/html-text");

            if (mode === "analyze") {
              const result = await run<AnalysisResult>("analyze", {
                text: extractHtmlText(input),
              });
              if (stale()) return;
              setAnalysis(result);
              setOutput("");
              setMeta({ ms: 0, note: "analyzed text content only (markup ignored)" });
              setAnnounce("Analysis of HTML text content finished");
              return;
            }

            const output = applyToHtmlTextNodes(input, (text) => {
              if (mode === "convert") {
                const standard = getStandard(standardId) ?? standards[0]!;
                return engine.convert(text, standard, direction, {
                  preserveExcluded,
                }).output;
              }
              if (mode === "twins") {
                return engine.swapTwins(text, direction, scope).output;
              }
              if (mode === "normalize") {
                return engine.normalizeText(text, strategy, scope).output;
              }
              return engine.generateTestText(text, {
                ratio: Number(ratio),
                scope,
              }).output;
            });
            if (stale()) return;
            setOutput(output);
            setAmbiguityCount(0);
            setMeta({
              ms: performance.now() - started,
              note: "HTML markup preserved — text nodes converted",
            });
            setAnnounce("HTML conversion finished");
          } catch (err) {
            if (stale()) return;
            const message = err instanceof Error ? err.message : String(err);
            const findings = (err as { findings?: string[] }).findings;
            setError({ message, findings });
            setOutput("");
            setMeta(null);
          }
          return;
        }

        try {
          if (mode === "convert") {
            const payload: ConvertPayload = { text: input, standardId, direction, preserveExcluded };
            const result = await run<ConvertResult>("convert", payload);
            if (stale()) return;
            setOutput(result.output);
            setAmbiguityCount(result.ambiguityHits.length);
            setMeta({ ms: result.ms, note: "" });
            setAnnounce(`Conversion finished: ${result.output.length} characters in ${result.ms.toFixed(1)} ms`);
          } else if (mode === "twins") {
            const payload: TwinsPayload = { text: input, direction, scope };
            const result = await run<{ output: string; swapped: number }>("twins", payload);
            if (stale()) return;
            setOutput(result.output);
            setAmbiguityCount(0);
            setMeta({ ms: 0, note: `${result.swapped} lookalike letters swapped` });
            setAnnounce(`Visual twin swap finished: ${result.swapped} letters replaced`);
          } else if (mode === "analyze") {
            const result = await run<AnalysisResult>("analyze", { text: input });
            if (stale()) return;
            setAnalysis(result);
            setOutput("");
            setAnnounce("Analysis finished");
          } else if (mode === "normalize") {
            const payload: NormalizePayload = { text: input, strategy, scope };
            const result = await run<{ output: string; wordsFixed: number }>("normalize", payload);
            if (stale()) return;
            setOutput(result.output);
            setAmbiguityCount(0);
            setMeta({ ms: 0, note: `${result.wordsFixed} mixed words resolved` });
            setAnnounce(`Normalization finished: ${result.wordsFixed} words fixed`);
          } else if (mode === "generate") {
            const payload: GeneratePayload = { text: input, ratio: Number(ratio), scope };
            const result = await run<{ output: string; injected: number; eligible: number }>("generate", payload);
            if (stale()) return;
            setOutput(result.output);
            setAmbiguityCount(0);
            setMeta({ ms: 0, note: `${result.injected} of ${result.eligible} eligible letters converted` });
            setAnnounce(`Robustness text generated: ${result.injected} letters converted`);
          }
        } catch (err) {
          if (stale()) return;
          const message = err instanceof Error ? err.message : String(err);
          const findings = (err as { findings?: string[] }).findings;
          setError({ message, findings });
          setOutput("");
          setMeta(null);
        }
      })();
    }, 180);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, mode, direction, standardId, scope, strategy, ratio, preserveExcluded, htmlMode]);

  // Ctrl/Cmd + S swaps direction and panes.
  const swapDirection = React.useCallback(() => {
    setDirection((d) => (d === "latin-to-cyrillic" ? "cyrillic-to-latin" : "latin-to-cyrillic"));
    if (output) {
      setInput(output);
      setOutput(input);
    }
  }, [input, output]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "s" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        swapDirection();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [swapDirection]);

  function insertFromKeyboard(token: string) {
    const el = inputRef.current;
    if (token === "CAPS") {
      setKeyboardCaps((v) => !v);
      return;
    }
    const insertion = keyboardCaps ? token.toUpperCase() : token;
    const start = el?.selectionStart ?? input.length;
    const end = el?.selectionEnd ?? input.length;
    const next = input.slice(0, start) + insertion + input.slice(end);
    setInput(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + insertion.length, start + insertion.length);
    });
  }

  const [keyboardCaps, setKeyboardCaps] = React.useState(false);

  const stats = React.useMemo(() => {
    const words = input.trim() ? input.trim().split(/\s+/).length : 0;
    const bytes = new TextEncoder().encode(input).length;
    return { chars: input.length, words, bytes };
  }, [input]);

  // Visual Twins / Normalize are 1:1 swaps — mark exactly which characters
  // changed script so the highlight view can underline them.
  const swappedFlags = React.useMemo(() => {
    if (mode !== "twins" && mode !== "normalize") return null;
    const inChars = Array.from(input);
    const outChars = Array.from(output);
    if (inChars.length === 0 || inChars.length !== outChars.length) return null;
    return outChars.map((ch, i) => ch !== inChars[i]);
  }, [mode, input, output]);

  const standard = standards.find((s) => s.meta.id === standardId);
  const languages = React.useMemo(
    () => [...new Set(standards.map((s) => s.meta.language))],
    [],
  );
  const showOutputPane = mode !== "analyze";
  const watermark = mode === "generate" && output.length > 0;

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <ModeBar value={mode} onChange={setMode} />

      {/* Controls row */}
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-lg border bg-card p-3">
        {mode === "convert" || mode === "twins" ? (
          <Button variant="outline" size="sm" onClick={swapDirection} aria-label="Swap direction (Ctrl+S)">
            <ArrowLeftRight aria-hidden />
            {direction === "latin-to-cyrillic" ? "Latin → Cyrillic" : "Cyrillic → Latin"}
          </Button>
        ) : null}

        {mode === "convert" ? (
          <div className="space-y-1.5">
            <Label htmlFor="standard" className="text-xs text-muted-foreground">Standard</Label>
            <Select value={standardId} onValueChange={setStandardId}>
              <SelectTrigger id="standard" size="sm" className="min-w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {languages.map((language) => (
                  <SelectGroup key={language}>
                    <SelectLabel>{language}</SelectLabel>
                    {standards
                      .filter((s) => s.meta.language === language)
                      .map((s) => (
                        <SelectItem key={s.meta.id} value={s.meta.id}>
                          {s.meta.name}
                        </SelectItem>
                      ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        {mode === "twins" || mode === "normalize" || mode === "generate" ? (
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Twin set</Label>
            <Select value={scope} onValueChange={(v) => setScope(v as HomoglyphScope)}>
              <SelectTrigger size="sm" className="min-w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="strict">Strict (identical forms)</SelectItem>
                <SelectItem value="extended">Extended (+ і ј ѕ)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ) : null}

        {mode === "normalize" ? (
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Strategy</Label>
            <div className="flex gap-1 rounded-lg border bg-muted/40 p-1">
              {(
                [
                  ["auto", "Word majority"],
                  ["force-cyrillic", "Force Cyrillic"],
                  ["force-latin", "Force Latin"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setStrategy(value)}
                  aria-pressed={strategy === value}
                  className={
                    strategy === value
                      ? "rounded-md bg-background px-2.5 py-1 text-xs font-medium shadow-sm"
                      : "rounded-md px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {mode === "generate" ? (
          <div className="space-y-1.5">
            <Label htmlFor="ratio" className="text-xs text-muted-foreground">Injection ratio</Label>
            <Select value={ratio} onValueChange={setRatio}>
              <SelectTrigger id="ratio" size="sm" className="min-w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RATIO_OPTIONS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {Math.round(Number(value) * 100)}%
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        {mode === "convert" ? (
          <div className="flex items-center gap-2">
            <Switch
              id="preserve"
              checked={preserveExcluded}
              onCheckedChange={setPreserveExcluded}
            />
            <Label htmlFor="preserve" className="text-xs">Preserve URLs, code, numbers &amp; [tokens]</Label>
          </div>
        ) : null}

        <div
          className="ml-auto flex items-center gap-2"
          title="Parses the input as HTML and converts only visible text nodes. Tags, attributes, URLs, <script>, <style>, <pre> and <code> stay untouched."
        >
          <Switch
            id="htmlmode"
            checked={htmlMode}
            onCheckedChange={setHtmlMode}
          />
          <Label htmlFor="htmlmode" className="text-xs">
            HTML mode — convert text only
          </Label>
        </div>
      </div>

      {mode === "generate" ? (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" aria-hidden />
          Synthetic test text for font rendering, OCR robustness and filter validation only.
          URLs, domains and known brand names are refused (anti-impersonation guard).
        </p>
      ) : null}

      {/* Panes — in Analyze mode the input takes the full width */}
      <div className={showOutputPane ? "grid gap-4 lg:grid-cols-2" : ""}>
        <FileDropZone
          className=""
          onText={(text) => setInput(text)}
        >
          <div className="flex h-full flex-col rounded-xl border bg-card">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Input · {direction === "latin-to-cyrillic" ? "Latin" : "Cyrillic"}
              </span>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon-sm" onClick={() => setInput("")} disabled={!input} aria-label="Clear input">
                  <Eraser aria-hidden />
                </Button>
              </div>
            </div>
            <Textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                mode === "generate"
                  ? "Paste the clean text you want to stress-test…"
                  : direction === "latin-to-cyrillic"
                    ? "Type or drop a file — e.g. Privet mir, drag & drop .txt / .md / .csv…"
                    : "Въведете или пуснете файл — например: Привет мир…"
              }
              className="h-[440px] resize-none border-0 font-mono text-sm shadow-none focus-visible:ring-0 dark:bg-transparent"
              spellCheck={false}
            />
            <div className="flex items-center justify-between border-t px-3 py-1.5 text-xs text-muted-foreground">
              <span>
                {stats.chars.toLocaleString("en-US")} chars · {stats.words.toLocaleString("en-US")} words · {formatBytes(stats.bytes)}
              </span>
              {workerState === "worker" ? (
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="size-3" aria-hidden /> Web Worker
                </span>
              ) : workerState === "main" ? (
                <span>Main thread</span>
              ) : null}
            </div>
            <div className="px-3 pb-3">
              <VirtualKeyboard onInsert={insertFromKeyboard} />
            </div>
          </div>
        </FileDropZone>

        {showOutputPane ? (
          <div className="flex h-full flex-col rounded-xl border bg-card">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {mode === "generate" ? "Synthetic test output" : `Output · ${direction === "latin-to-cyrillic" ? "Cyrillic" : "Latin"}`}
              </span>
              <div className="flex items-center gap-1">
                {mode !== "generate" && output ? (
                  <Button
                    variant={highlightOpen ? "secondary" : "ghost"}
                    size="icon-sm"
                    onClick={() => setHighlightOpen((v) => !v)}
                    aria-pressed={highlightOpen}
                    aria-label="Toggle script highlighting (Latin blue, Cyrillic amber, swapped letters underlined)"
                    title="Highlight scripts and swapped letters"
                  >
                    {highlightOpen ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                  </Button>
                ) : null}
                <CopyButton text={output} />
                <DownloadButton
                  text={
                    watermark && output
                      ? `${output}\n\n--- Synthetic homoglyph test text — for OCR / filter validation only ---`
                      : output
                  }
                  filename={`latin-cyrillic-${mode}.txt`}
                />
              </div>
            </div>

            {watermark ? (
              <p className="flex items-center gap-2 border-b border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                <TriangleAlert className="size-3.5" aria-hidden />
                Synthetic text — generated for OCR / filter robustness testing only
              </p>
            ) : null}

            {highlightOpen && output ? (
              <p className="flex flex-wrap gap-x-4 gap-y-1 border-b px-3 py-1.5 text-xs text-muted-foreground">
                <span className="text-blue-600 dark:text-blue-400">Latin</span>
                <span className="text-amber-600 dark:text-amber-400">Cyrillic</span>
                {swappedFlags ? (
                  <span className="rounded-sm bg-amber-500/25 underline decoration-amber-500/70 underline-offset-4">
                    swapped letter
                  </span>
                ) : null}
              </p>
            ) : null}

            {error ? (
              <div className="flex gap-3 p-4">
                <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
                <div className="space-y-1">
                  <p className="text-sm font-semibold">{error.message}</p>
                  {error.findings?.length ? (
                    <ul className="list-inside list-disc text-xs text-muted-foreground">
                      {error.findings.map((finding) => (
                        <li key={finding}>{finding}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="h-[440px] overflow-auto">
                {highlightOpen ? (
                  <ScriptHighlightedText text={output} swapped={swappedFlags} />
                ) : (
                  <Textarea
                    readOnly
                    value={output}
                    placeholder="Output appears here as you type…"
                    className="h-full resize-none border-0 font-mono text-sm shadow-none focus-visible:ring-0 dark:bg-transparent"
                    spellCheck={false}
                  />
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5 text-xs text-muted-foreground">
              <span>{meta?.note || `${output.length.toLocaleString("en-US")} chars`}</span>
              {meta && meta.ms > 0 ? <span>{meta.ms.toFixed(1)} ms</span> : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* Ambiguity badges */}
      {mode === "convert" && ambiguityCount > 0 ? (
        <p className="text-xs text-muted-foreground">
          <span className="mr-1 inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-amber-700 dark:text-amber-400">
            {ambiguityCount} ambiguous sequence{ambiguityCount === 1 ? "" : "s"}
          </span>
          e.g. “ts” may be ц or т+с depending on the word — check names carefully.
        </p>
      ) : null}

      {/* Analysis */}
      {mode === "analyze" && analysis ? (
        <div className="rounded-xl border bg-card p-4">
          <AnalysisPanel analysis={analysis} showMixedWords />
        </div>
      ) : null}

      {standard?.meta.notes && mode === "convert" ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          <strong className="font-medium">{standard.meta.name}:</strong>{" "}
          {standard.meta.notes}
          {standard.meta.reversible
            ? " Lossless round-trip."
            : " Not fully reversible — see ambiguity warnings."}
        </p>
      ) : null}
    </div>
  );
}
