"use client";

import * as React from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  Eraser,
  FileImage,
  FileUp,
  Info,
  Loader2,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  MAX_FILE_BYTES,
  readExif,
  stripMetadata,
  type ReadExifResult,
  type StripMetadataResult,
} from "../engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "cn";

type ViewState =
  | "idle"
  | "reading"
  | "ready"
  | "no-metadata"
  | "not-jpeg"
  | "too-large"
  | "invalid"
  | "error";

const NO_EXIF_WARNING = "No EXIF metadata was found in this JPEG.";

const KEY_PRIORITY = [
  "Make",
  "Model",
  "Software",
  "ModifyDate",
  "DateTimeOriginal",
  "CreateDate",
  "Orientation",
  "ImageWidth",
  "ImageHeight",
  "ExifImageWidth",
  "ExifImageHeight",
  "latitude",
  "longitude",
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatKey(key: string): string {
  return key
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ");
}

function formatValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "-";
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(6)));
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value === null || value === undefined) return "-";
  if (Array.isArray(value)) return value.map(formatValue).join(", ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function keyRank(key: string): number {
  const index = KEY_PRIORITY.indexOf(key);
  return index === -1 ? KEY_PRIORITY.length : index;
}

function isJpegCandidate(file: File): boolean {
  return file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name);
}

function cleanFileName(name: string): string {
  const base = name.replace(/\.jpe?g$/i, "").trim();
  return `${base === "" ? "image" : base}-clean.jpg`;
}

function errorHeading(state: ViewState): { title: string; icon: React.ReactNode } {
  switch (state) {
    case "not-jpeg":
      return { title: "Not a JPEG image", icon: <FileImage className="size-4 shrink-0" aria-hidden /> };
    case "too-large":
      return { title: "Over the size limit", icon: <AlertTriangle className="size-4 shrink-0" aria-hidden /> };
    case "error":
      return { title: "Could not read the file", icon: <AlertTriangle className="size-4 shrink-0" aria-hidden /> };
    default:
      return { title: "Invalid JPEG", icon: <AlertTriangle className="size-4 shrink-0" aria-hidden /> };
  }
}

export default function ExifViewerTool() {
  const [file, setFile] = React.useState<File | null>(null);
  const [state, setState] = React.useState<ViewState>("idle");
  const [message, setMessage] = React.useState<string | null>(null);
  const [exif, setExif] = React.useState<ReadExifResult | null>(null);
  const [bytes, setBytes] = React.useState<Uint8Array | null>(null);
  const [stripResult, setStripResult] = React.useState<StripMetadataResult | null>(null);
  const [stripping, setStripping] = React.useState(false);
  const [dragActive, setDragActive] = React.useState(false);
  const runRef = React.useRef(0);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const exifData = exif && exif.ok ? exif : null;

  const metadataEntries = React.useMemo(() => {
    if (!exifData) return [] as [string, unknown][];
    return Object.entries(exifData.metadata).sort(([first], [second]) => {
      const rankDifference = keyRank(first) - keyRank(second);
      return rankDifference !== 0 ? rankDifference : first.localeCompare(second);
    });
  }, [exifData]);

  const warnings = React.useMemo(
    () => (exifData?.warnings ?? []).filter((warning) => warning !== NO_EXIF_WARNING),
    [exifData],
  );

  const canClean = file !== null && bytes !== null && !stripping;
  const cleanName = cleanFileName(file?.name ?? "image.jpg");

  async function selectFile(next: File) {
    const runId = runRef.current + 1;
    runRef.current = runId;
    setFile(next);
    setState("reading");
    setMessage(null);
    setExif(null);
    setBytes(null);
    setStripResult(null);
    setStripping(false);
    setDragActive(false);

    if (next.size === 0) {
      setState("invalid");
      setMessage("The selected file is empty.");
      return;
    }
    if (next.size > MAX_FILE_BYTES) {
      setState("too-large");
      setMessage(`This JPEG is larger than the ${formatBytes(MAX_FILE_BYTES)} limit.`);
      return;
    }
    if (!isJpegCandidate(next)) {
      setState("not-jpeg");
      setMessage(
        "This file is not a JPEG image. Only .jpg and .jpeg files are supported; PNG, HEIC, and WebP are not.",
      );
      return;
    }

    try {
      const data = new Uint8Array(await next.arrayBuffer());
      if (runRef.current !== runId) return;
      const result = await readExif(data);
      if (runRef.current !== runId) return;
      setExif(result);
      if (!result.ok) {
        if (result.kind === "too-large") setState("too-large");
        else if (result.kind === "not-jpeg") setState("not-jpeg");
        else setState("invalid");
        setMessage(result.message);
        return;
      }
      setBytes(data);
      setState(result.tagsFound === 0 ? "no-metadata" : "ready");
    } catch {
      if (runRef.current !== runId) return;
      setState("error");
      setMessage(
        "The file could not be read from this device. It may have moved or become unreadable; choose it again.",
      );
    }
  }

  function clearFile() {
    runRef.current += 1;
    setFile(null);
    setState("idle");
    setMessage(null);
    setExif(null);
    setBytes(null);
    setStripResult(null);
    setStripping(false);
    setDragActive(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0];
    if (next) void selectFile(next);
  }

  function handleDragEnter(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(true);
  }

  function handleDragOver(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDragActive(true);
  }

  function handleDragLeave(event: React.DragEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setDragActive(false);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) void selectFile(dropped);
  }

  async function removeAndDownload() {
    if (!file || !bytes || stripping) return;
    setStripping(true);
    try {
      const result = stripMetadata(bytes);
      if (!result.ok) {
        setStripResult(result);
        toast.error(result.message);
        return;
      }
      setStripResult(result);
      const copy = new Uint8Array(result.output.byteLength);
      copy.set(result.output);
      const blob = new Blob([copy.buffer], { type: "image/jpeg" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = cleanName;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success(`Saved ${cleanName}`);
    } catch {
      toast.error("Could not prepare the cleaned JPEG.");
    } finally {
      setStripping(false);
    }
  }

  const errorState =
    state === "not-jpeg" || state === "too-large" || state === "invalid" || state === "error";
  const errorInfo = errorState ? errorHeading(state) : null;
  const gps = exifData?.gps ?? null;
  const hasGps = exifData?.hasGps ?? false;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          EXIF reading and metadata stripping run in your browser on your device. The selected JPEG
          and the cleaned copy stay in page memory and are not sent anywhere; there are no network
          requests. JPEG only (.jpg and .jpeg), up to {formatBytes(MAX_FILE_BYTES)} per file.
        </span>
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="border-b px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <FileImage className="size-3.5" aria-hidden />
                File
              </span>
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
                    <Label htmlFor="exv-file" className="flex items-center gap-1.5 text-xs font-medium">
                      <FileUp className="size-3.5" aria-hidden />
                      Choose a JPEG or drop it here
                    </Label>
                    <p id="exv-file-hint" className="text-[11px] text-muted-foreground">
                      JPEG only (.jpg, .jpeg). Up to {formatBytes(MAX_FILE_BYTES)}. PNG, HEIC, and
                      WebP are not supported.
                    </p>
                  </div>
                  <Input
                    ref={inputRef}
                    id="exv-file"
                    type="file"
                    accept=".jpg,.jpeg,image/jpeg"
                    onChange={handleInputChange}
                    aria-describedby="exv-file-hint"
                    className="min-w-0 cursor-pointer text-xs sm:max-w-64"
                  />
                </div>
                {dragActive ? (
                  <p className="mt-2 text-[11px] font-medium text-primary">Drop the JPEG to select it.</p>
                ) : null}
              </div>
              {file ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2">
                  <div className="min-w-0 space-y-0.5">
                    <p className="break-all font-mono text-[11px]">{file.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatBytes(file.size)} ({file.size.toLocaleString("en-US")} bytes)
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={clearFile}
                    aria-label="Clear selected file"
                  >
                    <Eraser aria-hidden /> Clear
                  </Button>
                </div>
              ) : null}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="border-b px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <Info className="size-3.5" aria-hidden />
                What is removed and kept
              </span>
            </div>
            <ul className="list-disc space-y-1 px-6 py-3 text-[11px] leading-relaxed text-muted-foreground">
              <li>Removed: EXIF (APP1), XMP (APP1), IPTC/Photoshop (APP13), and comment (COM) segments.</li>
              <li>Pixel data from SOS to EOI is copied byte for byte without re-encoding the image.</li>
              <li>APP0 JFIF headers and APP2 ICC color profiles are kept so colors and layout render the same.</li>
              <li>If no removable metadata is found, the downloaded copy is identical to the original bytes.</li>
              <li>This tool accepts JPEG only; PNG, HEIC, and WebP are not supported.</li>
            </ul>
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <Camera className="size-3.5" aria-hidden />
                Metadata
              </span>
              {exifData ? (
                <Badge variant="outline" className="text-[10px]">
                  {exifData.tagsFound} tag{exifData.tagsFound === 1 ? "" : "s"}
                </Badge>
              ) : null}
            </div>
            <div className="space-y-3 p-3">
              {state === "reading" ? (
                <div role="status" aria-live="polite" className="space-y-2 py-6 text-center">
                  <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    Reading EXIF metadata in your browser...
                  </p>
                </div>
              ) : null}

              {state === "idle" ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Choose a JPEG to inspect its EXIF metadata. Camera, date, software, orientation,
                  dimensions, and GPS details appear here.
                </p>
              ) : null}

              {errorState && errorInfo ? (
                <div
                  role="alert"
                  className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-3 text-xs text-destructive"
                >
                  <p className="flex items-center gap-1.5 font-medium">
                    {errorInfo.icon}
                    {errorInfo.title}
                  </p>
                  <p className="leading-relaxed">{message}</p>
                </div>
              ) : null}

              {state === "no-metadata" ? (
                <div className="space-y-2 rounded-lg border bg-muted/20 px-3 py-3 text-xs">
                  <p className="font-medium">No EXIF metadata found</p>
                  <p className="leading-relaxed text-muted-foreground">
                    This JPEG does not contain readable EXIF metadata. You can still download a copy
                    that removes XMP, IPTC, or comment metadata segments if any are present.
                  </p>
                </div>
              ) : null}

              {state === "ready" && exifData ? (
                <>
                  {hasGps ? (
                    <div
                      role="note"
                      className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
                    >
                      <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <div className="min-w-0 space-y-1">
                        <p className="font-medium">GPS location metadata found</p>
                        {gps ? (
                          <p className="break-all font-mono text-[11px]">
                            Latitude {gps.latitude.toFixed(6)}, Longitude {gps.longitude.toFixed(6)}
                          </p>
                        ) : (
                          <p>GPS tags are present, but no decodable coordinates were found.</p>
                        )}
                        <p>
                          GPS coordinates can reveal where a photo was taken. Remove metadata before
                          sharing this file.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {metadataEntries.length > 0 ? (
                    <dl className="divide-y overflow-hidden rounded-lg border bg-muted/10">
                      {metadataEntries.map(([key, value]) => (
                        <div
                          key={key}
                          className="flex flex-col gap-0.5 px-3 py-2 sm:grid sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:gap-3"
                        >
                          <dt className="break-words text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                            {formatKey(key)}
                          </dt>
                          <dd className="break-all font-mono text-[11px] text-foreground">
                            {formatValue(value)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      No readable metadata fields were found.
                    </p>
                  )}
                </>
              ) : null}

              {warnings.length > 0 ? (
                <ul className="space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
                  {warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="border-b px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <Eraser className="size-3.5" aria-hidden />
                Metadata-stripped copy
              </span>
            </div>
            <div className="space-y-3 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" onClick={() => void removeAndDownload()} disabled={!canClean}>
                  {stripping ? (
                    <Loader2 className="animate-spin" aria-hidden />
                  ) : (
                    <Download aria-hidden />
                  )}
                  {stripping ? "Preparing..." : "Remove metadata & download"}
                </Button>
                <span className="text-[11px] text-muted-foreground">
                  Saves {cleanName}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                The cleaned copy is written locally in your browser. Pixel data is not re-encoded;
                EXIF, XMP, IPTC/Photoshop, and comment segments are removed while APP0 JFIF headers
                and APP2 ICC color profiles are retained.
              </p>

              {stripResult && stripResult.ok ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="space-y-2 rounded-lg border bg-muted/20 p-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className="border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    >
                      <CheckCircle2 aria-hidden /> Clean copy ready
                    </Badge>
                    <span className="break-all font-mono text-[11px] text-muted-foreground">
                      {cleanName}
                    </span>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
                    <div className="rounded-md bg-muted/40 px-2 py-1.5">
                      <dt className="text-muted-foreground">Original</dt>
                      <dd className="font-mono">{formatBytes(stripResult.originalBytes)}</dd>
                    </div>
                    <div className="rounded-md bg-muted/40 px-2 py-1.5">
                      <dt className="text-muted-foreground">Output</dt>
                      <dd className="font-mono">{formatBytes(stripResult.outputBytes)}</dd>
                    </div>
                    <div className="rounded-md bg-muted/40 px-2 py-1.5">
                      <dt className="text-muted-foreground">Bytes removed</dt>
                      <dd className="font-mono">
                        {formatBytes(Math.max(0, stripResult.originalBytes - stripResult.outputBytes))}
                      </dd>
                    </div>
                  </dl>
                  {stripResult.removed.length === 0 ? (
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      No removable metadata segments were found; the downloaded copy is identical to
                      the original bytes.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      <p className="text-[11px] font-medium">Removed segments</p>
                      <ul className="space-y-1">
                        {stripResult.removed.map((item, index) => (
                          <li
                            key={`${item.marker}-${item.name}-${index}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-2 py-1 text-[11px]"
                          >
                            <span>{item.name}</span>
                            <span className="font-mono text-muted-foreground">
                              {formatBytes(item.bytes)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="break-words text-[11px] text-muted-foreground">
                    Kept: {stripResult.keptSegments.join(", ") || "none"}
                  </p>
                  {stripResult.warnings.length > 0 ? (
                    <ul className="space-y-1 text-[11px] text-muted-foreground">
                      {stripResult.warnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              {stripResult && !stripResult.ok ? (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  {stripResult.message}
                </p>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}