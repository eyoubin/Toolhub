"use client";

import * as React from "react";
import {
  AlertTriangle,
  Eraser,
  FileSearch,
  FileText,
  FolderOpen,
  Lock,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import {
  MAX_PDF_BYTES,
  MAX_PDF_PAGES,
  extractPdf,
  sizeLimitError,
  type PdfExtractionProgress,
  type PdfExtractionResult,
} from "../engine";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { formatBytes } from "@/components/tools/file-text-loader";

type FailureResult = Exclude<PdfExtractionResult, { state: "success" }>;

const ACCEPT = "application/pdf,.pdf";

function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

function markdownFileName(file: File | null): string {
  const base = (file?.name ?? "document").replace(/\.pdf$/i, "").trim();
  return (base === "" ? "document" : base) + ".md";
}

function tooLargeResult(file: File): PdfExtractionResult {
  return {
    state: "too-large",
    error:
      sizeLimitError(file.size) ??
      "This PDF is above the in-browser size limit.",
    byteLength: file.size,
    maxBytes: MAX_PDF_BYTES,
    pageCount: null,
    extractedPageCount: 0,
    characterCount: 0,
    warnings: [],
  };
}

function failureHeading(result: FailureResult): { title: string; icon: React.ReactNode } {
  switch (result.state) {
    case "encrypted":
      return {
        title: "Password-protected PDF",
        icon: <Lock className="size-4 shrink-0" aria-hidden />,
      };
    case "too-large":
      return {
        title: "Over the size limit",
        icon: <AlertTriangle className="size-4 shrink-0" aria-hidden />,
      };
    case "too-many-pages":
      return {
        title: "Over the page limit",
        icon: <AlertTriangle className="size-4 shrink-0" aria-hidden />,
      };
    case "no-text-layer":
      return {
        title: "No text layer found",
        icon: <ScanLine className="size-4 shrink-0" aria-hidden />,
      };
    default:
      return {
        title: "Not a usable PDF",
        icon: <FileSearch className="size-4 shrink-0" aria-hidden />,
      };
  }
}

function QuietNote({ message }: { message: string }) {
  return (
    <p className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
      {message}
    </p>
  );
}

export default function PdfToMarkdownTool() {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const runRef = React.useRef(0);
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<PdfExtractionResult | null>(null);
  const [progress, setProgress] = React.useState<PdfExtractionProgress | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const inputId = React.useId();

  React.useEffect(() => {
    if (!file) return;
    const selected = file;

    const runId = runRef.current + 1;
    runRef.current = runId;
    let cancelled = false;

    async function run() {
      setBusy(true);
      setResult(null);
      setProgress(null);
      setFileError(null);

      const sizeError = sizeLimitError(selected.size);
      if (sizeError) {
        if (!cancelled && runRef.current === runId) {
          setResult(tooLargeResult(selected));
          setBusy(false);
        }
        return;
      }

      try {
        const bytes = new Uint8Array(await selected.arrayBuffer());
        if (cancelled || runRef.current !== runId) return;
        const extraction = await extractPdf(bytes, {
          onProgress: (update) => {
            if (!cancelled && runRef.current === runId) setProgress(update);
          },
        });
        if (cancelled || runRef.current !== runId) return;
        setResult(extraction);
      } catch {
        if (!cancelled && runRef.current === runId) {
          setFileError(
            "The file could not be read from this device. It may have moved or become unreadable; open it again.",
          );
        }
      } finally {
        if (!cancelled && runRef.current === runId) setBusy(false);
      }
    }

    void run();

    return () => {
      cancelled = true;
    };
  }, [file]);

  function acceptFile(candidate: File | null): void {
    if (!candidate) return;
    if (!isPdfFile(candidate)) {
      setFileError("Choose a PDF file (.pdf). Other file types are not read.");
      return;
    }
    setFileError(null);
    setFile(candidate);
  }

  function clearFile(): void {
    runRef.current += 1;
    setFile(null);
    setResult(null);
    setProgress(null);
    setBusy(false);
    setFileError(null);
    setDragging(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  const success = result?.state === "success" ? result : null;
  const failure = result && result.state !== "success" ? result : null;
  const progressPercent =
    progress && progress.pageCount > 0
      ? Math.round((progress.pageNumber / progress.pageCount) * 100)
      : 0;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        The PDF is opened and parsed in this browser tab. Text extraction runs on your device, and
        the file and the generated Markdown are never sent to ToolHub.
      </p>

      <section
        aria-label="Open a PDF"
        className={
          "rounded-2xl border-2 border-dashed p-4 transition-colors focus-within:border-ring " +
          (dragging
            ? "border-primary bg-primary/5"
            : "border-border bg-card")
        }
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          acceptFile(event.dataTransfer.files?.[0] ?? null);
        }}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(event) => {
            acceptFile(event.target.files?.[0] ?? null);
            event.target.value = "";
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            className="rounded-full"
            onClick={() => inputRef.current?.click()}
            aria-label="Open a PDF file from this device"
          >
            <FolderOpen aria-hidden />
            Open PDF
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={clearFile}
            disabled={!file && !result && !fileError}
            aria-label="Clear the selected PDF and result"
          >
            <Eraser aria-hidden />
          </Button>
          <p className="text-xs text-muted-foreground">
            or drop a PDF onto this panel
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] leading-relaxed text-muted-foreground">
          <span className="font-mono">
            Limit: {formatBytes(MAX_PDF_BYTES)} and {MAX_PDF_PAGES.toLocaleString("en-US")} pages
          </span>
          <span>Text layer only. Scanned or image-only pages are reported, never OCRed.</span>
        </div>

        {file ? (
          <p className="mt-3 flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
            <FileText className="size-3.5 shrink-0" aria-hidden />
            {file.name} - {formatBytes(file.size)}
          </p>
        ) : null}
      </section>

      {fileError ? (
        <p
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs leading-relaxed text-destructive"
        >
          {fileError}
        </p>
      ) : null}

      {busy ? (
        <section
          aria-label="Extraction progress"
          className="space-y-2 rounded-2xl border bg-card px-4 py-3"
        >
          <p
            role="status"
            aria-live="polite"
            className="text-xs leading-relaxed text-muted-foreground"
          >
            {progress
              ? "Extracting text, page " +
                progress.pageNumber.toLocaleString("en-US") +
                " of " +
                progress.pageCount.toLocaleString("en-US") +
                "..."
              : "Opening the PDF in this browser..."}
          </p>
          <div
            role="progressbar"
            aria-label="Pages extracted"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress ? progressPercent : undefined}
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: progress ? progressPercent + "%" : "35%" }}
            />
          </div>
        </section>
      ) : null}

      {!busy && failure ? (
        <section
          role="alert"
          className="space-y-2 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-destructive"
        >
          <p className="flex items-center gap-2 text-xs font-semibold">
            {failureHeading(failure).icon}
            {failureHeading(failure).title}
          </p>
          <p className="text-xs leading-relaxed">{failure.error}</p>
          {failure.state === "too-large" ? (
            <p className="text-xs leading-relaxed">
              This file is {formatBytes(failure.byteLength)}; the workspace cap is{" "}
              {formatBytes(failure.maxBytes)}.
            </p>
          ) : null}
          {failure.state === "too-many-pages" ? (
            <p className="text-xs leading-relaxed">
              This file has {failure.pageCount.toLocaleString("en-US")} pages; the workspace cap is{" "}
              {failure.maxPages.toLocaleString("en-US")} pages.
            </p>
          ) : null}
          {failure.state === "no-text-layer" ? (
            <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-300">
              {failure.pageCount.toLocaleString("en-US")} page
              {failure.pageCount === 1 ? "" : "s"} read, with no embedded text layer. OCR is not
              part of this tool.
            </p>
          ) : null}
        </section>
      ) : null}

      {!busy && success ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Pages", value: success.pageCount.toLocaleString("en-US") },
              {
                label: "Pages with text",
                value: success.extractedPageCount.toLocaleString("en-US"),
              },
              { label: "Characters", value: success.characterCount.toLocaleString("en-US") },
              { label: "Warnings", value: success.warnings.length.toLocaleString("en-US") },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border bg-card px-4 py-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {item.label}
                </p>
                <p className="mt-1 font-mono text-lg font-semibold">{item.value}</p>
              </div>
            ))}
          </div>

          {success.warnings.length > 0 ? (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-amber-800 dark:text-amber-300">
              <p className="text-xs font-medium">Pages to check</p>
              <ul className="mt-1 space-y-1 text-xs leading-relaxed">
                {success.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <section
            aria-label="Markdown output"
            className="overflow-hidden rounded-2xl border bg-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Markdown output
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <CopyButton text={success.markdown} label="Copy Markdown" />
                <DownloadButton
                  text={success.markdown}
                  filename={markdownFileName(file)}
                  label="Download .md"
                />
              </div>
            </div>
            <pre
              tabIndex={0}
              aria-label="Extracted Markdown text"
              className="max-h-[480px] overflow-auto whitespace-pre-wrap break-words rounded-b-2xl bg-muted/20 p-4 font-mono text-xs leading-relaxed focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {success.markdown}
            </pre>
          </section>

          <QuietNote message="Markdown is assembled from the PDF text layer in reading order. Complex tables, columns, and figures may need cleanup before publishing. Headings are not inferred." />
        </>
      ) : null}

      {!file && !busy && !result && !fileError ? (
        <p className="rounded-2xl border bg-card px-4 py-8 text-center text-xs leading-relaxed text-muted-foreground">
          Open a text-layer PDF (up to 25 MB and 500 pages) to extract its text as Markdown.
          Everything runs in this browser, and image-only pages produce no text.
        </p>
      ) : null}
    </div>
  );
}