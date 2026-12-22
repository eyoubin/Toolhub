"use client";

import * as React from "react";
import { Eraser, Image as ImageIcon, Info, ShieldCheck, Wand2 } from "lucide-react";
import {
  MAX_SVG_BYTES,
  optimizeSvg,
  svgToDataUri,
  type SvgOptimizeResult,
} from "../engine";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import {
  FileTextLoader,
  formatBytes,
} from "@/components/tools/file-text-loader";

const SAMPLE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><!-- exported --><rect width="64" height="64" fill="#0f766e" rx="12"/><path d="M18 42 32 18l14 24z" fill="#ffffff"/></svg>';

export default function SvgOptimizerTool() {
  const [input, setInput] = React.useState("");
  const [result, setResult] = React.useState<SvgOptimizeResult | null>(null);
  const [busy, setBusy] = React.useState(false);

  function changeInput(value: string) {
    setInput(value);
    setResult(null);
  }

  async function optimize() {
    if (!input.trim()) return;
    setBusy(true);
    setResult(null);
    try {
      setResult(await optimizeSvg(input));
    } catch (error) {
      setResult({
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "The SVG could not be optimized in this browser.",
      });
    } finally {
      setBusy(false);
    }
  }

  const output = result?.ok ? result.output : "";
  const preview = output ? svgToDataUri(output) : "";
  const smaller = result?.ok && result.savingsBytes >= 0;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        The SVG is sanitized and optimized in this browser tab. SVGO is loaded on demand only for
        this workspace, and the markup is never uploaded. The preview uses an image data URI,
        never inline script-capable SVG.
      </p>

      <section className="flex flex-wrap items-end gap-x-5 gap-y-3 rounded-2xl border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2 pb-0.5">
          <FileTextLoader
            label="Open .svg"
            accept=".svg,image/svg+xml"
            maxBytes={MAX_SVG_BYTES}
            onText={changeInput}
            disabled={busy}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => changeInput(SAMPLE)}
            disabled={busy}
          >
            Load sample
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => changeInput("")}
            disabled={!input || busy}
            aria-label="Clear SVG input"
          >
            <Eraser aria-hidden />
          </Button>
        </div>
        <Button
          type="button"
          className="ml-auto rounded-full"
          onClick={optimize}
          disabled={!input.trim() || busy}
        >
          <Wand2 aria-hidden />
          {busy ? "Optimizing..." : "Optimize SVG"}
        </Button>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <Label htmlFor="svg-input" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              SVG input
            </Label>
            <span className="font-mono text-[11px] text-muted-foreground">
              {formatBytes(new TextEncoder().encode(input).length)} / {formatBytes(MAX_SVG_BYTES)}
            </span>
          </div>
          <Textarea
            id="svg-input"
            value={input}
            onChange={(event) => changeInput(event.target.value)}
            placeholder="Paste SVG markup or open an .svg file..."
            className="min-h-[380px] resize-y rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
          />
        </section>

        <section className="flex flex-col overflow-hidden rounded-2xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <Label htmlFor="svg-output" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Optimized SVG
            </Label>
            <div className="flex items-center gap-2">
              <CopyButton text={output} label="Copy SVG" />
              <DownloadButton text={output} filename="optimized.svg" label="Download SVG" />
            </div>
          </div>
          <Textarea
            id="svg-output"
            readOnly
            value={output}
            placeholder="The sanitized optimized SVG appears here."
            className="min-h-[230px] resize-y rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
            spellCheck={false}
            aria-label="Optimized SVG markup"
          />
          <div className="border-t px-4 py-3">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Preview</p>
            {preview ? (
              <div className="mt-2 flex min-h-40 items-center justify-center overflow-auto rounded-xl border bg-muted/30 p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview}
                  alt="Optimized SVG preview"
                  className="max-h-48 max-w-full"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : (
              <p className="mt-2 rounded-xl border border-dashed bg-muted/20 px-3 py-8 text-center text-xs text-muted-foreground">
                <ImageIcon className="mx-auto mb-2 size-5" aria-hidden />
                Optimize an SVG to preview the result as an image.
              </p>
            )}
          </div>
        </section>
      </div>

      {busy ? (
        <p className="rounded-2xl border bg-card px-4 py-3 text-xs text-muted-foreground" aria-live="polite">
          Loading the local optimizer and processing the SVG...
        </p>
      ) : result ? (
        result.ok ? (
          <section className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border bg-card px-4 py-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Original</p>
                <p className="mt-1 font-mono text-lg font-semibold">{formatBytes(result.originalBytes)}</p>
              </div>
              <div className="rounded-2xl border bg-card px-4 py-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Optimized</p>
                <p className="mt-1 font-mono text-lg font-semibold">{formatBytes(result.optimizedBytes)}</p>
              </div>
              <div className="rounded-2xl border bg-card px-4 py-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {smaller ? "Saved" : "Added"}
                </p>
                <p className="mt-1 font-mono text-lg font-semibold">{formatBytes(Math.abs(result.savingsBytes))}</p>
              </div>
              <div className="rounded-2xl border bg-card px-4 py-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Byte change</p>
                <p className="mt-1 font-mono text-lg font-semibold">{result.savingsPercent.toFixed(1)}%</p>
              </div>
            </div>

            {result.removed.length > 0 ? (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3">
                <p className="text-xs font-medium text-amber-800 dark:text-amber-300">Sanitizer changes</p>
                <ul className="mt-2 space-y-1 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                  {result.removed.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="rounded-2xl border bg-card px-4 py-3 text-xs text-muted-foreground">
                No scripts, event-handler attributes, or JavaScript URLs were present.
              </p>
            )}

            {result.warnings.length > 0 ? (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3">
                <p className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
                  <Info className="size-4" aria-hidden />
                  Review notes
                </p>
                <ul className="mt-2 space-y-1 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                  {result.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        ) : (
          <p role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs leading-relaxed text-destructive">
            {result.error}
          </p>
        )
      ) : (
        <p className="rounded-2xl border bg-card px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          Input is capped at 5 MB. Scripts, event handlers, and JavaScript URLs are removed before
          copy or download. Review external font, image, and filter references for the destination.
        </p>
      )}

      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        SVGO preset-default can convert shapes, shorten colors, and remove editor metadata. Compare
        the visual result before replacing a production asset.
      </p>
    </div>
  );
}
