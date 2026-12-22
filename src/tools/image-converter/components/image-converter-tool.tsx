"use client";

import * as React from "react";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Eraser,
  FileUp,
  Images,
  Info,
  Loader2,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_QUALITY,
  MAX_DIMENSION,
  MAX_FILES,
  MAX_FILE_BYTES,
  MAX_QUALITY,
  MIN_QUALITY,
  OUTPUT_FORMATS,
  convertImage,
  formatBytes,
  formatLabel,
  savingsPercent,
  validateFiles,
  type ImageValidationError,
  type OutputFormat,
} from "../engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "cn";

interface QueuedFile {
  id: string;
  file: File;
}

interface ResultRow {
  id: string;
  sourceName: string;
  ok: boolean;
  outputName?: string;
  blob?: Blob;
  mime?: string;
  sourceWidth?: number;
  sourceHeight?: number;
  width?: number;
  height?: number;
  originalBytes: number;
  outputBytes?: number;
  message?: string;
}

interface ProgressState {
  current: number;
  total: number;
}

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `img-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function parseDimension(value: string): number | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0) return undefined;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return Math.min(MAX_DIMENSION, Math.round(parsed));
}

function triggerDownload(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.rel = "noopener";
  anchor.click();
  URL.revokeObjectURL(url);
}

const FORMAT_HINTS: Record<OutputFormat, string> = {
  png: "PNG is lossless and ignores the quality slider; transparency is preserved.",
  jpeg: "JPEG is lossy and smaller; transparency is flattened onto a white background.",
  webp: "WebP is lossy and usually the smallest; transparency is preserved when supported.",
};

export default function ImageConverterTool() {
  const [queue, setQueue] = React.useState<QueuedFile[]>([]);
  const [format, setFormat] = React.useState<OutputFormat>("webp");
  const [quality, setQuality] = React.useState<number>(DEFAULT_QUALITY);
  const [maxWidth, setMaxWidth] = React.useState("");
  const [maxHeight, setMaxHeight] = React.useState("");
  const [aspectLock, setAspectLock] = React.useState(true);
  const [results, setResults] = React.useState<ResultRow[]>([]);
  const [validationErrors, setValidationErrors] = React.useState<ImageValidationError[]>([]);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [progress, setProgress] = React.useState<ProgressState | null>(null);
  const [downloadingAll, setDownloadingAll] = React.useState(false);
  const [dragActive, setDragActive] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const runRef = React.useRef(0);

  React.useEffect(() => {
    return () => {
      runRef.current += 1;
    };
  }, []);

  const successCount = results.filter((row) => row.ok).length;
  const failureCount = results.length - successCount;
  const canConvert = queue.length > 0 && !busy;
  const hasContent = queue.length > 0 || results.length > 0 || validationErrors.length > 0;


  function addFiles(incoming: File[]) {
    if (incoming.length === 0) return;
    if (busy) return;
    const nextQueue: QueuedFile[] = [
      ...queue,
      ...incoming.map((file) => ({ id: makeId(), file })),
    ];
    const validation = validateFiles(
      nextQueue.map((item) => ({ name: item.file.name, size: item.file.size })),
    );
    if (!validation.ok) {
      setValidationErrors(validation.errors);
      return;
    }
    setValidationErrors([]);
    setNotice(null);
    setResults([]);
    setQueue(nextQueue);
    setDragActive(false);
  }

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files ? Array.from(event.target.files) : [];
    addFiles(selected);
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleDragEnter(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!busy) setDragActive(true);
  }

  function handleDragOver(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    if (!busy) setDragActive(true);
  }

  function handleDragLeave(event: React.DragEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDragActive(false);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    const dropped = event.dataTransfer.files ? Array.from(event.dataTransfer.files) : [];
    addFiles(dropped);
  }

  function removeQueued(id: string) {
    if (busy) return;
    setQueue((current) => current.filter((item) => item.id !== id));
    setResults([]);
    setValidationErrors([]);
    setNotice(null);
  }

  function resetAll() {
    runRef.current += 1;
    setQueue([]);
    setResults([]);
    setValidationErrors([]);
    setNotice(null);
    setBusy(false);
    setProgress(null);
    setDownloadingAll(false);
    setDragActive(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function runConvert() {
    if (queue.length === 0 || busy) return;

    const trimmedWidth = maxWidth.trim();
    const trimmedHeight = maxHeight.trim();
    const parsedWidth = parseDimension(maxWidth);
    const parsedHeight = aspectLock ? parseDimension(maxHeight) : undefined;

    if (trimmedWidth.length > 0 && parsedWidth === undefined) {
      setNotice("Enter a positive number of pixels for the maximum width, or leave it empty.");
      return;
    }
    if (aspectLock && trimmedHeight.length > 0 && parsedHeight === undefined) {
      setNotice("Enter a positive number of pixels for the maximum height, or leave it empty.");
      return;
    }

    const runId = runRef.current + 1;
    runRef.current = runId;
    setBusy(true);
    setNotice(null);
    setValidationErrors([]);
    setResults([]);
    setProgress({ current: 1, total: queue.length });

    const converted: ResultRow[] = [];

    for (let index = 0; index < queue.length; index += 1) {
      if (runRef.current !== runId) return;
      setProgress({ current: index + 1, total: queue.length });
      const item = queue[index];
      let row: ResultRow;
      try {
        const outcome = await convertImage(item.file, {
          format,
          quality,
          maxWidth: parsedWidth,
          maxHeight: parsedHeight,
        });
        if (runRef.current !== runId) return;
        if (outcome.ok) {
          row = {
            id: item.id,
            sourceName: item.file.name,
            ok: true,
            outputName: outcome.name,
            blob: outcome.blob,
            mime: outcome.mime,
            sourceWidth: outcome.sourceWidth,
            sourceHeight: outcome.sourceHeight,
            width: outcome.width,
            height: outcome.height,
            originalBytes: outcome.originalBytes,
            outputBytes: outcome.outputBytes,
          };
        } else {
          row = {
            id: item.id,
            sourceName: item.file.name,
            ok: false,
            originalBytes: item.file.size,
            message: outcome.message,
          };
        }
      } catch {
        row = {
          id: item.id,
          sourceName: item.file.name,
          ok: false,
          originalBytes: item.file.size,
          message: "Unexpected error while converting this image.",
        };
      }
      converted.push(row);
      setResults([...converted]);
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }

    if (runRef.current !== runId) return;
    setBusy(false);
    setProgress(null);

    const okCount = converted.filter((row) => row.ok).length;
    const failed = converted.length - okCount;
    if (failed === 0) {
      toast.success(`Converted ${okCount} image${okCount === 1 ? "" : "s"}`);
    } else {
      toast.error(`Converted ${okCount} of ${converted.length}; ${failed} failed`);
    }
  }

  function downloadRow(row: ResultRow) {
    if (!row.ok || !row.blob || !row.outputName) return;
    triggerDownload(row.blob, row.outputName);
    toast.success(`Saved ${row.outputName}`);
  }

  async function downloadAll() {
    if (busy || downloadingAll) return;
    const ready = results.filter((row) => row.ok && row.blob && row.outputName);
    if (ready.length === 0) return;
    setDownloadingAll(true);
    try {
      for (const row of ready) {
        if (row.blob && row.outputName) {
          triggerDownload(row.blob, row.outputName);
          await new Promise<void>((resolve) => setTimeout(resolve, 150));
        }
      }
      toast.success(`Saved ${ready.length} converted image${ready.length === 1 ? "" : "s"}`);
    } finally {
      setDownloadingAll(false);
    }
  }

  const progressPercent = progress ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Image conversion runs in your browser. Each image is decoded, resized, and re-encoded on a
          canvas in this tab using your own device, and converted files are saved straight from page
          memory. Re-encoding removes EXIF metadata such as camera details and GPS location, which
          protects privacy but also drops EXIF orientation (images are turned upright while decoding).
          WebP output depends on your browser&apos;s canvas encoder. Limits: up to {MAX_FILES} images,{" "}
          {formatBytes(MAX_FILE_BYTES)} each, and {MAX_DIMENSION.toLocaleString("en-US")} px per side;
          larger images are scaled down to fit.
        </span>
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <Images className="size-3.5" aria-hidden />
                Images
              </span>
              <Badge variant="outline">
                {queue.length} of {MAX_FILES} selected
              </Badge>
            </div>
            <div
              className={cn(
                "space-y-3 p-3 transition-colors",
                dragActive ? "bg-primary/5 ring-2 ring-inset ring-primary/40" : "",
              )}
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <div className="rounded-lg border border-dashed p-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <Label htmlFor="ic-files" className="flex items-center gap-1.5 text-xs font-medium">
                      <FileUp className="size-3.5" aria-hidden />
                      Choose images or drop them here
                    </Label>
                    <p id="ic-files-hint" className="text-[11px] text-muted-foreground">
                      PNG, JPEG, or WebP. Up to {MAX_FILES} images, {formatBytes(MAX_FILE_BYTES)} each.
                      Runs in your browser.
                    </p>
                  </div>
                  <Input
                    ref={inputRef}
                    id="ic-files"
                    type="file"
                    multiple
                    accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                    onChange={handleInputChange}
                    disabled={busy}
                    aria-describedby="ic-files-hint"
                    className="min-w-0 cursor-pointer text-xs sm:max-w-64"
                  />
                </div>
                {dragActive ? (
                  <p className="mt-2 text-[11px] font-medium text-primary">
                    Drop the images to add them to the batch.
                  </p>
                ) : null}
              </div>

              {validationErrors.length > 0 ? (
                <div
                  role="alert"
                  className="space-y-1 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] text-destructive"
                >
                  {validationErrors.map((error, index) => (
                    <p key={`${error.state}-${error.fileName ?? index}`} className="flex items-start gap-1.5">
                      <XCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      <span>{error.message}</span>
                    </p>
                  ))}
                </div>
              ) : null}

              {queue.length === 0 ? (
                <p className="py-3 text-center text-xs text-muted-foreground">
                  No images selected yet. Add up to {MAX_FILES} local images to convert.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {queue.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="break-all font-mono text-[11px]">{item.file.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatBytes(item.file.size)}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => removeQueued(item.id)}
                        disabled={busy}
                        aria-label={`Remove ${item.file.name} from the batch`}
                      >
                        <X aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="border-b px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <Info className="size-3.5" aria-hidden />
                Conversion options
              </span>
            </div>
            <div className="space-y-4 p-3">
              <div className="space-y-1.5">
                <Label htmlFor="ic-format" className="text-xs font-medium text-muted-foreground">
                  Output format
                </Label>
                <Select
                  value={format}
                  onValueChange={(value) => setFormat(value as OutputFormat)}
                  disabled={busy}
                >
                  <SelectTrigger id="ic-format" className="w-full sm:w-48" aria-describedby="ic-format-hint">
                    <SelectValue placeholder="Choose a format" />
                  </SelectTrigger>
                  <SelectContent>
                    {OUTPUT_FORMATS.map((option) => (
                      <SelectItem key={option} value={option}>
                        {formatLabel(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p id="ic-format-hint" className="text-[11px] text-muted-foreground">
                  {FORMAT_HINTS[format]}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="ic-quality" className="text-xs font-medium text-muted-foreground">
                    Quality
                  </Label>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {format === "png" ? "Lossless" : `${Math.round(quality * 100)}%`}
                  </span>
                </div>
                <input
                  id="ic-quality"
                  type="range"
                  min={MIN_QUALITY}
                  max={MAX_QUALITY}
                  step={0.01}
                  value={quality}
                  onChange={(event) => setQuality(Number(event.target.value))}
                  disabled={busy || format === "png"}
                  aria-describedby="ic-quality-hint"
                  className="h-2 w-full cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50"
                />
                <p id="ic-quality-hint" className="text-[11px] text-muted-foreground">
                  {format === "png"
                    ? "PNG output is lossless, so the quality slider does not apply."
                    : "Lower values produce smaller files with more visible artifacts. Applies to JPEG and WebP."}
                </p>
              </div>

              <fieldset className="space-y-3">
                <legend className="text-xs font-medium text-muted-foreground">Resize (optional)</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="ic-max-width" className="text-[11px] text-muted-foreground">
                      Max width (px)
                    </Label>
                    <Input
                      id="ic-max-width"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={MAX_DIMENSION}
                      step={1}
                      value={maxWidth}
                      onChange={(event) => setMaxWidth(event.target.value)}
                      placeholder="Original"
                      disabled={busy}
                      className="text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ic-max-height" className="text-[11px] text-muted-foreground">
                      Max height (px)
                    </Label>
                    <Input
                      id="ic-max-height"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={MAX_DIMENSION}
                      step={1}
                      value={maxHeight}
                      onChange={(event) => setMaxHeight(event.target.value)}
                      placeholder="Original"
                      disabled={busy || !aspectLock}
                      aria-describedby="ic-resize-hint"
                      className="text-xs"
                    />
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Switch
                    id="ic-aspect-lock"
                    checked={aspectLock}
                    onCheckedChange={(checked) => setAspectLock(checked)}
                    disabled={busy}
                  />
                  <div className="min-w-0 space-y-0.5">
                    <Label htmlFor="ic-aspect-lock" className="text-xs">
                      Lock aspect ratio
                    </Label>
                    <p id="ic-resize-hint" className="text-[11px] text-muted-foreground">
                      Aspect ratio is always preserved. Leave a field empty to keep the original
                      dimension. With the lock on, both limits form a bounding box; with it off, the
                      max height field is ignored and only the max width applies. Values above{" "}
                      {MAX_DIMENSION.toLocaleString("en-US")} px are capped.
                    </p>
                  </div>
                </div>
              </fieldset>

              {notice ? (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] text-destructive"
                >
                  {notice}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" onClick={() => void runConvert()} disabled={!canConvert}>
                  {busy ? (
                    <Loader2 className="animate-spin" aria-hidden />
                  ) : (
                    <Images aria-hidden />
                  )}
                  {busy ? "Converting..." : "Convert images"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetAll}
                  disabled={!hasContent}
                >
                  <Eraser aria-hidden /> Clear all
                </Button>
              </div>
            </div>
          </section>
        </div>

        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Download className="size-3.5" aria-hidden />
              Results
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {results.length > 0 ? (
                <Badge variant="outline">
                  {successCount} ready
                  {failureCount > 0 ? `, ${failureCount} failed` : ""}
                </Badge>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void downloadAll()}
                disabled={successCount === 0 || busy || downloadingAll}
              >
                {downloadingAll ? (
                  <Loader2 className="animate-spin" aria-hidden />
                ) : (
                  <Download aria-hidden />
                )}
                {downloadingAll ? "Saving..." : "Download all"}
              </Button>
            </div>
          </div>

          <div className="space-y-3 p-3">
            {busy && progress ? (
              <div role="status" aria-live="polite" className="space-y-2 rounded-lg border bg-muted/20 p-3">
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  Converting {progress.current} of {progress.total}...
                </p>
                <div
                  role="progressbar"
                  aria-label="Image conversion progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progressPercent}
                  className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            ) : null}

            {results.length === 0 ? (
              busy ? null : (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Select images, choose output settings, and convert. Converted files appear here
                  with before and after dimensions, file sizes, savings, and download buttons.
                </p>
              )
            ) : (
              <ul className="space-y-2" aria-live="polite">
                {results.map((row) => {
                  if (!row.ok || !row.outputName || !row.blob) {
                    return (
                      <li
                        key={row.id}
                        className="space-y-1 rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-[11px] text-destructive"
                      >
                        <p className="flex items-start gap-1.5 break-all font-semibold">
                          <XCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                          <span>{row.sourceName}</span>
                        </p>
                        <p className="pl-5">{row.message ?? "Could not convert this image."}</p>
                      </li>
                    );
                  }

                  const saved = savingsPercent(row.originalBytes, row.outputBytes ?? 0);
                  const savedText =
                    saved >= 0
                      ? `${saved}% smaller`
                      : `${Math.abs(saved)}% larger`;

                  return (
                    <li key={row.id} className="space-y-2 rounded-lg border bg-muted/20 p-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <p className="break-all text-xs font-semibold">{row.sourceName}</p>
                          <p className="break-all font-mono text-[11px] text-muted-foreground">
                            {row.outputName}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={
                            saved >= 0
                              ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : ""
                          }
                        >
                          <CheckCircle2 aria-hidden />
                          {savedText}
                        </Badge>
                      </div>

                      <div className="grid gap-1 text-[11px] text-muted-foreground sm:grid-cols-2">
                        <p className="flex flex-wrap items-center gap-1">
                          <span className="font-medium text-foreground">Dimensions:</span>
                          <span className="font-mono">
                            {row.sourceWidth} x {row.sourceHeight}
                          </span>
                          <ArrowRight className="size-3" aria-hidden />
                          <span className="font-mono">
                            {row.width} x {row.height}
                          </span>
                        </p>
                        <p className="flex flex-wrap items-center gap-1">
                          <span className="font-medium text-foreground">Size:</span>
                          <span className="font-mono">{formatBytes(row.originalBytes)}</span>
                          <ArrowRight className="size-3" aria-hidden />
                          <span className="font-mono">{formatBytes(row.outputBytes ?? 0)}</span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-muted-foreground">
                          {formatLabel(format)} output. EXIF metadata removed.
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => downloadRow(row)}
                          disabled={downloadingAll}
                          aria-label={`Download ${row.outputName}`}
                        >
                          <Download aria-hidden /> Download
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
