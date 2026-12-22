"use client";

import * as React from "react";
import {
  AlertTriangle,
  Download,
  Eraser,
  FileArchive,
  FileSearch,
  FileText,
  FileUp,
  FolderOpen,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  MAX_ARCHIVE_BYTES,
  MAX_ENTRIES,
  MAX_PREVIEW_BYTES,
  inspectZip,
  readEntry,
  readEntryBytes,
  sanitizeEntryName,
  type ZipEntryInfo,
  type InspectZipResult,
  type ReadEntryResult,
} from "../engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "cn";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const precision = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${Number(value.toFixed(precision))} ${units[unitIndex] ?? "B"}`;
}

function formatEntryDate(date: string | null): string {
  if (!date) return "Not set";
  return date.replace("T", " ").slice(0, 19);
}

export default function ZipInspectorTool() {
  const [file, setFile] = React.useState<File | null>(null);
  const [archiveBytes, setArchiveBytes] = React.useState<Uint8Array | null>(null);
  const [inspectResult, setInspectResult] = React.useState<InspectZipResult | null>(null);
  const [inspectBusy, setInspectBusy] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [selectedName, setSelectedName] = React.useState<string | null>(null);
  const [preview, setPreview] = React.useState<ReadEntryResult | null>(null);
  const [previewBusy, setPreviewBusy] = React.useState(false);
  const [downloadBusy, setDownloadBusy] = React.useState(false);

  const [dragActive, setDragActive] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const inspectRunRef = React.useRef(0);
  const previewRunRef = React.useRef(0);

  const success = inspectResult?.status === "success" ? inspectResult : null;
  const selectedEntry =
    success && selectedName
      ? success.entries.find((entry) => entry.name === selectedName) ?? null
      : null;

  function resetPreviewState() {
    previewRunRef.current += 1;
    setSelectedName(null);
    setPreview(null);
    setPreviewBusy(false);
    setDownloadBusy(false);
  }

  function clearFile() {
    inspectRunRef.current += 1;
    previewRunRef.current += 1;
    setFile(null);
    setArchiveBytes(null);
    setInspectResult(null);
    setInspectBusy(false);
    setLoadError(null);
    setSelectedName(null);
    setPreview(null);
    setPreviewBusy(false);
    setDownloadBusy(false);
    setDragActive(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function inspectFile(next: File) {
    const runId = inspectRunRef.current + 1;
    inspectRunRef.current = runId;
    resetPreviewState();
    setFile(next);
    setArchiveBytes(null);
    setInspectResult(null);
    setLoadError(null);
    setDragActive(false);

    if (next.size === 0) {
      setInspectBusy(false);
      setInspectResult({ status: "empty-input" });
      return;
    }
    if (next.size > MAX_ARCHIVE_BYTES) {
      setInspectBusy(false);
      setInspectResult({
        status: "too-large",
        byteLength: next.size,
        maxBytes: MAX_ARCHIVE_BYTES,
      });
      return;
    }

    setInspectBusy(true);
    try {
      const buffer = await next.arrayBuffer();
      if (inspectRunRef.current !== runId) return;
      const bytes = new Uint8Array(buffer);
      setArchiveBytes(bytes);
      const result = await inspectZip(bytes);
      if (inspectRunRef.current !== runId) return;
      setInspectResult(result);
    } catch (caught) {
      if (inspectRunRef.current !== runId) return;
      setArchiveBytes(null);
      setInspectResult(null);
      setLoadError(
        caught instanceof Error
          ? `Could not read this file: ${caught.message}`
          : "Could not read this file.",
      );
    } finally {
      if (inspectRunRef.current === runId) setInspectBusy(false);
    }
  }

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0];
    if (next) void inspectFile(next);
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
    if (dropped) void inspectFile(dropped);
  }

  async function selectEntry(entry: ZipEntryInfo) {
    if (!archiveBytes) return;
    const runId = previewRunRef.current + 1;
    previewRunRef.current = runId;
    setSelectedName(entry.name);
    setPreview(null);
    setDownloadBusy(false);

    if (entry.isDirectory) {
      setPreviewBusy(false);
      return;
    }

    setPreviewBusy(true);
    try {
      const result = await readEntry(archiveBytes, entry.name);
      if (previewRunRef.current !== runId) return;
      setPreview(result);
    } catch (caught) {
      if (previewRunRef.current !== runId) return;
      setPreview({
        status: "error",
        message:
          caught instanceof Error
            ? `Could not read this entry: ${caught.message}`
            : "Could not read this entry.",
      });
    } finally {
      if (previewRunRef.current === runId) setPreviewBusy(false);
    }
  }

  async function downloadSelected() {
    if (!archiveBytes || !selectedName) return;
    const runId = previewRunRef.current;
    setDownloadBusy(true);
    try {
      const result = await readEntryBytes(archiveBytes, selectedName);
      if (previewRunRef.current !== runId) return;
      if (result.status !== "bytes") {
        if (result.status === "not-found") {
          toast.error("The selected entry was not found in this archive.");
        } else if (result.status === "too-large") {
          if ("message" in result) {
            toast.error(result.message);
          } else {
            toast.error(
              `This entry is too large to download (${formatBytes(result.byteLength)}).`,
            );
          }
        } else {
          toast.error(result.message);
        }
        return;
      }
      const filename = sanitizeEntryName(selectedName);
      const buffer = new ArrayBuffer(result.bytes.byteLength);
      new Uint8Array(buffer).set(result.bytes);
      const blob = new Blob([buffer], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${filename}`);
    } catch (caught) {
      toast.error(
        caught instanceof Error
          ? `Could not download this entry: ${caught.message}`
          : "Could not download this entry.",
      );
    } finally {
      if (previewRunRef.current === runId) setDownloadBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          This tool runs in your browser. The selected ZIP archive is read locally on your device and
          never leaves it; there are no network requests. Limits: up to {formatBytes(MAX_ARCHIVE_BYTES)}{" "}
          per archive, the first {MAX_ENTRIES.toLocaleString("en-US")} entries listed, and{" "}
          {formatBytes(MAX_PREVIEW_BYTES)} of text per preview.
        </span>
      </p>

      {loadError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {loadError}
        </p>
      ) : null}

      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="border-b px-3 py-2">
          <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <FileArchive className="size-3.5" aria-hidden />
            ZIP archive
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
                <Label htmlFor="zi-file" className="flex items-center gap-1.5 text-xs font-medium">
                  <FileUp className="size-3.5" aria-hidden />
                  Choose a .zip archive or drop it here
                </Label>
                <p id="zi-file-hint" className="text-[11px] text-muted-foreground">
                  .zip archive up to {formatBytes(MAX_ARCHIVE_BYTES)}. Inspection runs in your
                  browser.
                </p>
              </div>
              <Input
                ref={inputRef}
                id="zi-file"
                type="file"
                accept=".zip,application/zip"
                onChange={handleInputChange}
                aria-describedby="zi-file-hint"
                className="min-w-0 cursor-pointer text-xs sm:max-w-64"
              />
            </div>
            {dragActive ? (
              <p className="mt-2 text-[11px] font-medium text-primary">
                Drop the archive to inspect it.
              </p>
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
                aria-label="Clear selected archive"
              >
                <Eraser aria-hidden /> Clear
              </Button>
            </div>
          ) : null}
        </div>
      </section>

      {!file && !inspectBusy ? (
        <p className="rounded-lg border bg-card px-3 py-8 text-center text-xs text-muted-foreground">
          Pick a .zip archive up to {formatBytes(MAX_ARCHIVE_BYTES)} to list its entries and preview
          small text files.
        </p>
      ) : null}

      {inspectBusy ? (
        <p
          role="status"
          className="flex items-center justify-center gap-2 rounded-lg border bg-card px-3 py-8 text-center text-xs text-muted-foreground"
        >
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
          Reading archive and listing entries...
        </p>
      ) : null}

      {!inspectBusy && inspectResult?.status === "empty-input" ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          The selected file is empty (0 bytes). Choose a ZIP archive with content.
        </p>
      ) : null}

      {!inspectBusy && inspectResult?.status === "invalid-zip" ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {inspectResult.message}
        </p>
      ) : null}

      {!inspectBusy && inspectResult?.status === "too-large" ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          This archive is {formatBytes(inspectResult.byteLength)} (
          {inspectResult.byteLength.toLocaleString("en-US")} bytes), above the{" "}
          {formatBytes(inspectResult.maxBytes)} limit. Nothing was inspected; split the archive and
          try again.
        </p>
      ) : null}

      {!inspectBusy && success ? (
        <div className="space-y-4">
          {success.warnings.length > 0 ? (
            <div
              role="status"
              className="space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300"
            >
              {success.warnings.map((warning, index) => (
                <p key={`${index}-${warning}`} className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  <span>{warning}</span>
                </p>
              ))}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            <span>
              Entries:{" "}
              <span className="font-mono text-foreground">
                {success.shownEntries.toLocaleString("en-US")}
              </span>{" "}
              shown of{" "}
              <span className="font-mono text-foreground">
                {success.totalEntries.toLocaleString("en-US")}
              </span>
            </span>
            <span>Archive order preserved</span>
            {success.truncated ? (
              <span className="text-amber-700 dark:text-amber-300">
                List truncated to the first {MAX_ENTRIES.toLocaleString("en-US")} entries
              </span>
            ) : null}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <FileSearch className="size-3.5" aria-hidden />
                  Entries
                </span>
                <Badge variant="secondary">
                  {success.shownEntries.toLocaleString("en-US")} /{" "}
                  {success.totalEntries.toLocaleString("en-US")}
                </Badge>
              </div>
              {success.entries.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-muted-foreground">
                  Archive contains no entries.
                </p>
              ) : (
                <div className="max-h-[420px] overflow-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <caption className="sr-only">
                      ZIP archive entries with name, type, size, compressed size, and date
                    </caption>
                    <thead className="sticky top-0 z-10 bg-muted/95">
                      <tr className="border-b">
                        <th scope="col" className="px-3 py-2 font-medium text-muted-foreground">
                          Name
                        </th>
                        <th
                          scope="col"
                          className="px-3 py-2 text-right font-medium text-muted-foreground"
                        >
                          Size
                        </th>
                        <th
                          scope="col"
                          className="px-3 py-2 text-right font-medium text-muted-foreground"
                        >
                          Compressed
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium text-muted-foreground">
                          Date
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {success.entries.map((entry, index) => {
                        const active = entry.name === selectedName;
                        return (
                          <tr
                            key={`${entry.name}-${index}`}
                            className={cn(
                              "border-b last:border-0",
                              active ? "bg-primary/10" : "hover:bg-muted/40",
                            )}
                          >
                            <td className="max-w-[240px] px-3 py-1.5">
                              <button
                                type="button"
                                onClick={() => void selectEntry(entry)}
                                aria-pressed={active}
                                className="flex w-full min-w-0 items-center gap-1.5 rounded-sm text-left font-mono text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                {entry.isDirectory ? (
                                  <FolderOpen
                                    className="size-3.5 shrink-0 text-muted-foreground"
                                    aria-hidden
                                  />
                                ) : (
                                  <FileText
                                    className="size-3.5 shrink-0 text-muted-foreground"
                                    aria-hidden
                                  />
                                )}
                                <span className="truncate" title={entry.name}>
                                  {entry.name}
                                </span>
                                {entry.isDirectory ? (
                                  <Badge variant="secondary" className="ml-1">
                                    Directory
                                  </Badge>
                                ) : null}
                              </button>
                            </td>
                            <td
                              className="whitespace-nowrap px-3 py-1.5 text-right font-mono text-[11px]"
                              title={`${entry.size.toLocaleString("en-US")} bytes`}
                            >
                              {entry.isDirectory ? "-" : formatBytes(entry.size)}
                            </td>
                            <td
                              className="whitespace-nowrap px-3 py-1.5 text-right font-mono text-[11px]"
                              title={`${entry.compressedSize.toLocaleString("en-US")} bytes`}
                            >
                              {entry.isDirectory ? "-" : formatBytes(entry.compressedSize)}
                            </td>
                            <td
                              className="whitespace-nowrap px-3 py-1.5 font-mono text-[11px] text-muted-foreground"
                              title={entry.date ?? undefined}
                            >
                              {formatEntryDate(entry.date)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <FileText className="size-3.5" aria-hidden />
                  Preview
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {preview?.status === "text" && preview.text ? (
                    <CopyButton text={preview.text} label="Copy text" />
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void downloadSelected()}
                    disabled={
                      !archiveBytes ||
                      !selectedEntry ||
                      selectedEntry.isDirectory ||
                      downloadBusy
                    }
                  >
                    {downloadBusy ? (
                      <Loader2 className="animate-spin" aria-hidden />
                    ) : (
                      <Download aria-hidden />
                    )}
                    {downloadBusy ? "Preparing..." : "Download entry"}
                  </Button>
                </div>
              </div>
              <div className="min-w-0 p-3">
                {!selectedName ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    Select an entry to preview its contents and download it.
                  </p>
                ) : selectedEntry?.isDirectory ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    This entry is a folder and has no file content to preview or download.
                  </p>
                ) : previewBusy ? (
                  <p
                    role="status"
                    className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground"
                  >
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    Reading entry...
                  </p>
                ) : !preview ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    No preview available.
                  </p>
                ) : preview.status === "text" ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <span className="break-all font-mono">{selectedName}</span>
                      <span>
                        {formatBytes(preview.byteLength)} total
                        {preview.truncated
                          ? `, first ${formatBytes(MAX_PREVIEW_BYTES)} shown`
                          : ""}
                      </span>
                    </div>
                    {preview.warnings.map((warning, index) => (
                      <p
                        key={`${index}-${warning}`}
                        role="status"
                        className="flex items-start gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300"
                      >
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                        <span>{warning}</span>
                      </p>
                    ))}
                    {preview.text ? (
                      <pre className="max-h-[360px] overflow-auto rounded-lg bg-muted/40 p-3 font-mono text-[11px] whitespace-pre-wrap break-words">
                        {preview.text}
                      </pre>
                    ) : (
                      <p className="rounded-lg bg-muted/40 px-3 py-6 text-center text-xs text-muted-foreground">
                        This text entry is empty (0 bytes).
                      </p>
                    )}
                  </div>
                ) : preview.status === "binary" ? (
                  <div className="space-y-2 rounded-lg border bg-muted/30 px-3 py-6 text-center text-xs text-muted-foreground">
                    <p>{preview.message}</p>
                    <p className="font-mono text-[11px]">
                      {formatBytes(preview.byteLength)} ({preview.byteLength.toLocaleString("en-US")}{" "}
                      bytes). Use Download entry to save the file.
                    </p>
                  </div>
                ) : preview.status === "too-large" ? (
                  <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-6 text-center text-xs text-amber-800 dark:text-amber-300">
                    <p>
                      This entry is {formatBytes(preview.byteLength)} (
                      {preview.byteLength.toLocaleString("en-US")} bytes), too large to preview as
                      text. Download the entry to read the full file.
                    </p>
                  </div>
                ) : preview.status === "not-found" ? (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  >
                    The selected entry was not found in this archive.
                  </p>
                ) : (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  >
                    {preview.message}
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}
