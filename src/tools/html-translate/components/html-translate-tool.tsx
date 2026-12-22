"use client";

import * as React from "react";
import {
  ArrowRight,
  Eraser,
  Eye,
  Globe,
  Info,
  Languages,
  LoaderCircle,
} from "lucide-react";
import { toast } from "sonner";
import { LANGUAGES, SOURCE_LANGUAGE_CODES, languageName } from "../engine/languages";
import { detectLanguage, type DetectResult } from "../engine/detect";
import { loadSetting, saveSetting } from "@/lib/storage";
import {
  collectHtmlTextNodes,
  extractHtmlText,
  isFullDocument,
} from "@/lib/html-text";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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

interface TranslateResponse {
  segments?: string[];
  detected?: string | null;
  failedCount?: number;
  ms?: number;
  provider?: string;
  error?: string;
}

const STORAGE_KEY = "toolhub.html-translate.v1";

function chunkBatches(texts: string[], maxItems: number, maxChars: number): number[][] {
  const batches: number[][] = [];
  let current: number[] = [];
  let chars = 0;
  texts.forEach((text, index) => {
    if (current.length >= maxItems || (chars + text.length > maxChars && current.length > 0)) {
      batches.push(current);
      current = [];
      chars = 0;
    }
    current.push(index);
    chars += text.length;
  });
  if (current.length > 0) batches.push(current);
  return batches;
}

export default function HtmlTranslateTool() {
  const [input, setInput] = React.useState("");
  const [output, setOutput] = React.useState("");
  // Language choices persist locally like every other tool setting.
  const [initial] = React.useState(() =>
    loadSetting<{ source?: string; target?: string }>(STORAGE_KEY, {}),
  );
  const [source, setSource] = React.useState(
    initial.source === "auto" || SOURCE_LANGUAGE_CODES.has(initial.source ?? "")
      ? (initial.source as string)
      : "auto",
  );
  const [target, setTarget] = React.useState(
    SOURCE_LANGUAGE_CODES.has(initial.target ?? "")
      ? (initial.target as string)
      : "en",
  );
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [localDetect, setLocalDetect] = React.useState<DetectResult | null>(null);
  const [meta, setMeta] = React.useState<{
    detected: string | null;
    ms: number;
    provider: string;
    nodes: number;
  } | null>(null);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [announce, setAnnounce] = React.useState("");

  // Heuristic language chip, debounced while typing.
  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (!input.trim()) {
        setLocalDetect(null);
        return;
      }
      try {
        setLocalDetect(detectLanguage(extractHtmlText(input)));
      } catch {
        setLocalDetect(null);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [input]);

  React.useEffect(() => {
    saveSetting(STORAGE_KEY, { source, target });
  }, [source, target]);

  // Ctrl/Cmd + Enter translates from anywhere on the page.
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        void translate();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  async function translate() {
    if (!input.trim() || busy) return;
    setBusy(true);
    setError(null);
    setAnnounce("Translation started");
    try {
      const nodes = collectHtmlTextNodes(input);
      if (nodes.length === 0) {
        toast.error("No translatable text content found in the input.");
        return;
      }
      const batches = chunkBatches(nodes, 20, 3000);
      const results: string[] = new Array(nodes.length);
      let detected: string | null = null;
      let provider = "";
      let ms = 0;
      let failedBlocks = 0;

      // Small concurrency pool over the batches.
      let next = 0;
      const workers = Array.from({ length: Math.min(3, batches.length) }, async () => {
        while (next < batches.length) {
          const batchIndex = next++;
          const indexes = batches[batchIndex] as number[];
          const res = await fetch("/api/tools/html-translate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              segments: indexes.map((i) => nodes[i]),
              source,
              target,
            }),
          });
          const data = (await res.json()) as TranslateResponse;
          if (!res.ok || !data.segments) {
            throw new Error(data.error ?? `Translation failed (${res.status})`);
          }
          indexes.forEach((nodeIndex, i) => {
            results[nodeIndex] = data.segments?.[i] ?? "";
          });
          if (data.detected) detected = data.detected;
          provider = data.provider ?? provider;
          ms += data.ms ?? 0;
          failedBlocks += data.failedCount ?? 0;
        }
      });
      await Promise.all(workers);

      const outputHtml = await replaceNodes(input, results);
      setOutput(outputHtml);
      setMeta({
        detected,
        ms,
        provider,
        nodes: nodes.length,
      });
      setAnnounce(
        failedBlocks > 0
          ? `Translated with ${failedBlocks} blocks left untranslated — press Translate again to retry them`
          : `Translation finished: ${nodes.length} text blocks in ${languageName(target)}`,
      );
      if (failedBlocks > 0) {
        toast.warning(
          `${failedBlocks} block(s) hit the rate limit — press Translate again (already-done blocks are cached and instant)`,
        );
      } else {
        toast.success(`Translated ${nodes.length} text blocks to ${languageName(target)}`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      setAnnounce("Translation failed");
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="sr-only">{announce}</div>

      <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        Unlike other tools on this platform, translation cannot run fully in your
        browser: pressing Translate sends the HTML&apos;s <strong>text content only</strong> through
        this site&apos;s server to the translation provider. Tags, attributes, URLs and code never leave the page.
      </p>

      {/* Controls */}
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 rounded-lg border bg-card p-3">
        <div className="space-y-1.5">
          <Label htmlFor="source-lang" className="text-xs text-muted-foreground">From</Label>
          <Select value={source} onValueChange={setSource}>
            <SelectTrigger id="source-lang" size="sm" className="min-w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">Auto-detect</SelectItem>
              <SelectGroup>
                <SelectLabel>Languages</SelectLabel>
                {LANGUAGES.map((language) => (
                  <SelectItem key={language.code} value={language.code}>
                    {language.name} · {language.native}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <ArrowRight className="mb-2 size-4 text-muted-foreground" aria-hidden />

        <div className="space-y-1.5">
          <Label htmlFor="target-lang" className="text-xs text-muted-foreground">To</Label>
          <Select value={target} onValueChange={setTarget}>
            <SelectTrigger id="target-lang" size="sm" className="min-w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Languages</SelectLabel>
                {LANGUAGES.map((language) => (
                  <SelectItem key={language.code} value={language.code}>
                    {language.name} · {language.native}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <Button onClick={translate} disabled={busy || !input.trim()} className="ml-auto" size="sm" title="Ctrl/Cmd + Enter">
          {busy ? (
            <LoaderCircle className="animate-spin" aria-hidden />
          ) : (
            <Languages aria-hidden />
          )}
          {busy ? "Translating…" : "Translate"}
        </Button>
      </div>

      {/* Detection chip */}
      {localDetect ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Globe className="size-3.5" aria-hidden />
          Detected text language (heuristic, text nodes only):
          <span className="rounded-full border bg-muted/50 px-2 py-0.5 font-medium text-foreground">
            {localDetect.name}
          </span>
          <span className="tabular-nums">{Math.round(localDetect.confidence * 100)}%</span>
          {meta?.detected ? (
            <span className="text-foreground/80">
              · provider: {languageName(meta.detected)}
            </span>
          ) : null}
        </p>
      ) : null}

      {/* Panes */}
      <div className="grid gap-4 lg:grid-cols-2">
        <FileDropZone className="" onText={(text) => setInput(text)}>
          <div className="flex h-full flex-col rounded-xl border bg-card">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Input · HTML
              </span>
              <Button variant="ghost" size="icon-sm" onClick={() => setInput("")} disabled={!input} aria-label="Clear input">
                <Eraser aria-hidden />
              </Button>
            </div>
            <Textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={'Paste HTML — a fragment or a full document. e.g.\n<div class="card">\n  <h1>Velkommen</h1>\n  <p>Dit medlemskab er udløbet!</p>\n</div>'}
              className="h-[440px] resize-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
              spellCheck={false}
            />
            <div className="flex items-center justify-between border-t px-3 py-1.5 text-xs text-muted-foreground">
              <span>{input.length.toLocaleString("en-US")} chars</span>
              <span>[tokens], {"{a,x}"} &amp; (Aa,x) macros are never translated</span>
            </div>
          </div>
        </FileDropZone>

        <div className="flex h-full flex-col rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Output · {languageName(target)}
            </span>
            <div className="flex items-center gap-1">
              {output ? (
                <Button
                  variant={previewOpen ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setPreviewOpen((v) => !v)}
                  aria-pressed={previewOpen}
                >
                  <Eye aria-hidden />
                  {previewOpen ? "HTML source" : "Preview"}
                </Button>
              ) : null}
              <CopyButton text={output} />
              <DownloadButton
                text={output}
                filename={isFullDocument(output) ? "translated.html" : "translated-fragment.html"}
              />
            </div>
          </div>

          {error ? (
            <p role="alert" className="p-4 text-sm text-destructive">{error}</p>
          ) : previewOpen && output ? (
            <iframe
              sandbox=""
              srcDoc={output}
              title="Translated HTML preview"
              className="h-[440px] w-full rounded-b-xl bg-white"
            />
          ) : (
            <Textarea
              readOnly
              value={output}
              placeholder="Translated HTML appears here — same structure, new language."
              className="h-[440px] resize-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
              spellCheck={false}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5 text-xs text-muted-foreground">
            <span>
              {meta
                ? `${meta.nodes} text blocks · ${meta.provider || "provider"}${meta.detected ? ` · source: ${languageName(meta.detected)}` : ""}`
                : `${output.length.toLocaleString("en-US")} chars`}
            </span>
            {meta && meta.ms > 0 ? <span>{(meta.ms / 1000).toFixed(1)}s</span> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

async function replaceNodes(html: string, texts: string[]): Promise<string> {
  const { applyToHtmlTextNodes } = await import("@/lib/html-text");
  let cursor = 0;
  return applyToHtmlTextNodes(html, () => texts[cursor++] ?? "");
}
