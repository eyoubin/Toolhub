"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  FolderOpen,
  Info,
  Loader2,
  RotateCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  MAX_FILES,
  MAX_FILE_BYTES,
  MAX_TOTAL_PAGES,
  buildOutputOrder,
  buildPdf,
  checkFileCount,
  checkFileSize,
  checkTotalPages,
  createPreviewDocument,
  formatBytes,
  loadPdfFile,
  normalizeRotation,
  type LoadedPdfFile,
  type OutputPageSpec,
  type PdfErrorState,
  type PdfFailure,
  type PreviewDocument,
  type Rotation,
} from "../engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { PageReaderDialog, PageThumbnail } from "./page-preview";

interface WorkingPage {
  key: string;
  sourceIndex: number;
  baseRotation: Rotation;
  rotation: Rotation;
}

interface WorkingFile {
  id: string;
  name: string;
  size: number;
  bytes: Uint8Array;
  sourcePageCount: number;
  pages: WorkingPage[];
  preview: PreviewDocument;
}

type BusyAction = "open" | "build" | null;

const STATE_LABELS: Record<PdfErrorState, string> = {
  "too-many-files": "Too many files",
  "too-large": "File too large",
  "too-many-pages": "Too many pages",
  encrypted: "Encrypted PDF",
  "invalid-pdf": "Invalid PDF",
  "no-pages": "No pages",
  unknown: "Could not build",
};

function isPdf(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `pdf-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function outputFileName(files: WorkingFile[]): string {
  const base = (files[0]?.name ?? "pdf")
    .replace(/\.pdf$/i, "")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${base || "pdf"}-pages.pdf`;
}

function toPdfBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

export default function PdfPageToolkitTool() {
  const [files, setFiles] = React.useState<WorkingFile[]>([]);
  const [notice, setNotice] = React.useState<PdfFailure | null>(null);
  const [busy, setBusy] = React.useState<BusyAction>(null);
  const [dragging, setDragging] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const dragDepth = React.useRef(0);
  const sessionsRef = React.useRef<Map<string, PreviewDocument>>(new Map());
  const [readerKey, setReaderKey] = React.useState<string | null>(null);

  const totalPages = files.reduce((sum, file) => sum + file.pages.length, 0);
  const busyNow = busy !== null;

  const outputOrder = React.useMemo(() => buildOutputOrder(files), [files]);
  const readerIndex = readerKey
    ? outputOrder.findIndex((entry) => entry.pageKey === readerKey)
    : -1;
  const readerEntry = readerIndex >= 0 ? (outputOrder[readerIndex] ?? null) : null;
  const readerFile = readerEntry
    ? (files.find((file) => file.id === readerEntry.fileId) ?? null)
    : null;
  const readerSession = readerFile?.preview ?? null;

  React.useEffect(() => {
    const sessions = sessionsRef.current;
    return () => {
      for (const session of sessions.values()) session.destroy();
      sessions.clear();
    };
  }, []);

  async function openFiles(list: FileList | File[]) {
    const incoming = Array.from(list);
    if (incoming.length === 0 || busyNow) return;

    const notPdf = incoming.find((file) => !isPdf(file));
    if (notPdf) {
      setNotice({
        ok: false,
        state: "invalid-pdf",
        message: `${notPdf.name} is not a PDF. This workspace opens .pdf files only.`,
        fileName: notPdf.name,
      });
      return;
    }

    const countError = checkFileCount(files.length + incoming.length);
    if (countError) {
      setNotice(countError);
      return;
    }

    for (const file of incoming) {
      const sizeError = checkFileSize(file.size);
      if (sizeError) {
        setNotice({ ...sizeError, fileName: file.name, message: `${file.name}: ${sizeError.message}` });
        return;
      }
    }

    setBusy("open");
    setNotice(null);
    const added: WorkingFile[] = [];
    let runningTotal = totalPages;

    try {
      for (const file of incoming) {
        let bytes: Uint8Array;
        try {
          bytes = new Uint8Array(await file.arrayBuffer());
        } catch {
          setNotice({
            ok: false,
            state: "invalid-pdf",
            message: `Could not read ${file.name}. The file may be locked or unreadable.`,
            fileName: file.name,
          });
          return;
        }

        const loaded = await loadPdfFile({
          id: makeId(),
          name: file.name,
          size: file.size,
          bytes,
        });
        if (!loaded.ok) {
          setNotice(loaded);
          return;
        }

        const pageError = checkTotalPages(runningTotal + loaded.file.pageCount);
        if (pageError) {
          setNotice({
            ...pageError,
            fileName: file.name,
            message: `${file.name}: ${pageError.message}`,
          });
          return;
        }

        runningTotal += loaded.file.pageCount;
        added.push(toWorkingFile(loaded.file));
      }

      for (const file of added) {
        sessionsRef.current.set(file.id, file.preview);
      }

      setFiles((previous) => [...previous, ...added]);
    } finally {
      setBusy(null);
    }
  }

  function toWorkingFile(file: LoadedPdfFile): WorkingFile {
    return {
      id: file.id,
      name: file.name,
      size: file.size,
      bytes: file.bytes,
      sourcePageCount: file.pageCount,
      pages: file.pages.map((page) => ({
        key: `${file.id}-${page.index}`,
        sourceIndex: page.index,
        baseRotation: page.rotation,
        rotation: 0,
      })),
      preview: createPreviewDocument(file.bytes),
    };
  }

  function movePage(fileId: string, index: number, direction: -1 | 1) {
    setFiles((previous) =>
      previous.map((file) => {
        if (file.id !== fileId) return file;
        const target = index + direction;
        if (target < 0 || target >= file.pages.length) return file;
        const pages = [...file.pages];
        const [moved] = pages.splice(index, 1);
        pages.splice(target, 0, moved);
        return { ...file, pages };
      }),
    );
  }

  function rotatePage(fileId: string, key: string) {
    setFiles((previous) =>
      previous.map((file) => {
        if (file.id !== fileId) return file;
        return {
          ...file,
          pages: file.pages.map((page) =>
            page.key === key
              ? { ...page, rotation: ((page.rotation + 90) % 360) as Rotation }
              : page,
          ),
        };
      }),
    );
  }

  function deletePage(fileId: string, key: string) {
    setFiles((previous) =>
      previous.map((file) =>
        file.id === fileId
          ? { ...file, pages: file.pages.filter((page) => page.key !== key) }
          : file,
      ),
    );
  }

  function removeFile(fileId: string) {
    const session = sessionsRef.current.get(fileId);
    if (session) {
      session.destroy();
      sessionsRef.current.delete(fileId);
    } else {
      files.find((file) => file.id === fileId)?.preview.destroy();
    }
    const removed = files.find((file) => file.id === fileId);
    if (removed && readerKey && removed.pages.some((page) => page.key === readerKey)) {
      setReaderKey(null);
    }
    setFiles((previous) => previous.filter((file) => file.id !== fileId));
  }

  async function handleBuild() {
    if (busyNow || totalPages === 0) return;
    setBusy("build");
    setNotice(null);

    try {
      const pageOrder: OutputPageSpec[] = files.flatMap((file) =>
        file.pages.map((page) => ({
          fileId: file.id,
          pageIndex: page.sourceIndex,
          rotation: normalizeRotation(page.baseRotation + page.rotation),
        })),
      );

      const result = await buildPdf(
        files.map((file) => ({ id: file.id, name: file.name, bytes: file.bytes })),
        pageOrder,
      );

      if (!result.ok) {
        setNotice(result);
        return;
      }

      const filename = outputFileName(files);
      const blob = new Blob([toPdfBuffer(result.bytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success(`Saved ${filename}`);
    } catch {
      setNotice({
        ok: false,
        state: "unknown",
        message: "The PDF could not be built in this browser. Try fewer pages or a different file.",
      });
    } finally {
      setBusy(null);
    }
  }

  function handleDragEnter(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (busyNow) return;
    dragDepth.current += 1;
    setDragging(true);
  }

  function handleDragOver(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  }

  function handleDragLeave(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (busyNow) return;
    void openFiles(event.dataTransfer.files);
  }

  return (
    <div className="space-y-4" aria-busy={busyNow}>
      <p className="flex items-start gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        PDFs are opened, previewed, and rebuilt inside this browser tab. Source files, rendered
        thumbnails, and the exported PDF are never uploaded. Page previews use pdfjs and page
        operations use pdf-lib, both loaded on demand for this workspace only.
      </p>

      <div
        className={cn(
          "relative space-y-3 rounded-2xl border border-dashed bg-muted/20 p-3 transition-colors",
          dragging && "border-primary/70 bg-primary/5",
        )}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const selected = event.currentTarget.files;
              void openFiles(selected ?? []);
              event.currentTarget.value = "";
            }}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => inputRef.current?.click()}
            disabled={busyNow}
          >
            <FolderOpen aria-hidden />
            {busy === "open" ? "Opening..." : "Open PDF files"}
          </Button>
          <span className="text-xs text-muted-foreground">
            or drop PDFs anywhere in this panel.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-mono">
            {files.length} / {MAX_FILES} files
          </Badge>
          <Badge variant="outline" className="font-mono">
            {totalPages} / {MAX_TOTAL_PAGES} pages
          </Badge>
          <Badge variant="outline" className="font-mono">
            {formatBytes(MAX_FILE_BYTES)} per file
          </Badge>
        </div>

        {dragging ? (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-background/85">
            <p className="flex items-center gap-2 text-sm font-medium">
              <FolderOpen className="size-5" aria-hidden />
              Drop PDF files to open them
            </p>
          </div>
        ) : null}
      </div>

      {busy === "open" ? (
        <p role="status" className="flex items-center gap-2 rounded-2xl border bg-card px-4 py-3 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Reading PDF page structure in this browser...
        </p>
      ) : null}

      {notice ? (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs leading-relaxed text-destructive"
        >
          <p className="flex items-start gap-2">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              <span className="font-semibold uppercase tracking-wide">
                {STATE_LABELS[notice.state]}:
              </span>{" "}
              {notice.message}
            </span>
          </p>
        </div>
      ) : null}

      {files.length === 0 ? (
        <p className="rounded-2xl border bg-card px-4 py-8 text-center text-xs leading-relaxed text-muted-foreground">
          Open up to {MAX_FILES} PDFs, {formatBytes(MAX_FILE_BYTES)} each and {MAX_TOTAL_PAGES}{" "}
          pages total. Merge them in file order, preview each page, reorder or delete pages,
          rotate pages, then build one new PDF.
        </p>
      ) : (
        <div className="space-y-4">
          {files.map((file) => (
            <section
              key={file.id}
              aria-label={file.name}
              className="overflow-hidden rounded-2xl border bg-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {formatBytes(file.size)} - {file.pages.length} of {file.sourcePageCount} pages
                    kept
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeFile(file.id)}
                  disabled={busyNow}
                  aria-label={`Remove ${file.name} from the workspace`}
                >
                  <X aria-hidden />
                  Remove file
                </Button>
              </div>

              {file.pages.length === 0 ? (
                <p className="border-b border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
                  All pages from this file are deleted. Remove the file or reopen it to keep pages.
                </p>
              ) : (
                <ol className="divide-y">
                  {file.pages.map((page, index) => {
                    const effectiveRotation = normalizeRotation(page.baseRotation + page.rotation);
                    return (
                      <li key={page.key} className="flex flex-wrap items-center gap-3 px-3 py-2">
                        <PageThumbnail
                          session={file.preview}
                          pageIndex={page.sourceIndex}
                          baseRotation={page.baseRotation}
                          rotationDelta={page.rotation}
                          onOpen={() => setReaderKey(page.key)}
                          openLabel={`Open preview of page ${index + 1} from ${file.name}`}
                          selected={readerKey === page.key}
                        />
                        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-muted px-1.5 font-mono text-[11px]">
                          {index + 1}
                        </span>
                        <span className="text-xs">Page {page.sourceIndex + 1}</span>
                        {effectiveRotation !== 0 ? (
                          <Badge variant="secondary">{effectiveRotation} deg</Badge>
                        ) : null}
                        <div className="ml-auto flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setReaderKey(page.key)}
                            disabled={busyNow}
                            aria-label={`Preview page ${index + 1} from ${file.name}`}
                          >
                            <Eye aria-hidden />
                            Preview
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => movePage(file.id, index, -1)}
                            disabled={busyNow || index === 0}
                            aria-label={`Move page ${index + 1} in ${file.name} up`}
                          >
                            <ArrowUp aria-hidden />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => movePage(file.id, index, 1)}
                            disabled={busyNow || index === file.pages.length - 1}
                            aria-label={`Move page ${index + 1} in ${file.name} down`}
                          >
                            <ArrowDown aria-hidden />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => rotatePage(file.id, page.key)}
                            disabled={busyNow}
                            aria-label={`Rotate page ${index + 1} in ${file.name} 90 degrees clockwise`}
                          >
                            <RotateCw aria-hidden />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => deletePage(file.id, page.key)}
                            disabled={busyNow}
                            aria-label={`Delete page ${index + 1} from ${file.name}`}
                          >
                            <Trash2 aria-hidden />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-3">
        <div>
          <p className="text-sm font-medium">Build one PDF</p>
          <p className="text-xs text-muted-foreground">
            {totalPages === 0
              ? "Keep at least one page to build a PDF."
              : `${totalPages} page${totalPages === 1 ? "" : "s"} will be written in the order shown and downloaded from this device.`}
          </p>
        </div>
        <Button
          type="button"
          className="rounded-full"
          onClick={handleBuild}
          disabled={busyNow || totalPages === 0}
        >
          {busy === "build" ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Download aria-hidden />
          )}
          {busy === "build" ? "Building..." : "Build PDF"}
        </Button>
      </div>

      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        Thumbnails and the reader view are rendered locally with pdfjs so you can check orientation
        and order before building. Page content and images are copied as pdf-lib handles them. Form
        fields, interactive links, annotations, JavaScript, and attachments may not survive the
        rebuild, so check the download before relying on those features.
      </p>

      <PageReaderDialog
        open={readerEntry !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setReaderKey(null);
        }}
        entry={readerEntry}
        session={readerSession}
        position={readerIndex}
        total={outputOrder.length}
        onPrevious={() => {
          if (readerIndex > 0) {
            const previous = outputOrder[readerIndex - 1];
            if (previous) setReaderKey(previous.pageKey);
          }
        }}
        onNext={() => {
          if (readerIndex >= 0 && readerIndex < outputOrder.length - 1) {
            const next = outputOrder[readerIndex + 1];
            if (next) setReaderKey(next.pageKey);
          }
        }}
      />
    </div>
  );
}