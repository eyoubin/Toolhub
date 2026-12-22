/**
 * On-device PDF page preview renderer.
 *
 * pdfjs is loaded through a dynamic import on first use and only ever receives
 * a copy of a stored file's bytes: pdfjs transfers or detaches the buffer it is
 * given, so the bytes kept for the pdf-lib build step are never handed over.
 * Every failure resolves to a typed result instead of throwing into React.
 */

import { normalizeRotation, type Rotation } from "./types";

export type PreviewFailureReason =
  | "load-failed"
  | "render-failed"
  | "cancelled"
  | "destroyed";

export type PreviewFailure = {
  ok: false;
  reason: PreviewFailureReason;
  message: string;
};

export type PreviewLoadResult =
  | { ok: true; document: PdfDocumentProxyLike }
  | PreviewFailure;

export type PreviewRenderResult =
  | { ok: true; size: CanvasSize }
  | PreviewFailure;

export interface PdfRenderTaskLike {
  promise: Promise<void>;
  cancel: () => void;
}

export interface PdfPageViewportLike {
  width: number;
  height: number;
}

export interface PdfPageProxyLike {
  getViewport: (parameters: { scale: number; rotation: number }) => PdfPageViewportLike;
  render: (parameters: {
    canvas: HTMLCanvasElement;
    viewport: PdfPageViewportLike;
  }) => PdfRenderTaskLike;
}

export interface PdfDocumentProxyLike {
  getPage: (pageNumber: number) => Promise<PdfPageProxyLike>;
}

export interface PdfLoadingTaskLike {
  promise: Promise<PdfDocumentProxyLike>;
  destroy: () => Promise<void>;
}

interface PdfJsModuleLike {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (parameters: Record<string, unknown>) => PdfLoadingTaskLike;
}

let pdfJsPromise: Promise<PdfJsModuleLike> | null = null;

async function loadPdfJs(): Promise<PdfJsModuleLike> {
  if (!pdfJsPromise) {
    pdfJsPromise = import("pdfjs-dist/legacy/build/pdf.mjs")
      .then((module) => {
        const pdfjs = module as unknown as PdfJsModuleLike;
        if (typeof window !== "undefined") {
          pdfjs.GlobalWorkerOptions.workerSrc = new URL(
            "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
            import.meta.url,
          ).toString();
        }
        return pdfjs;
      })
      .catch((error: unknown) => {
        pdfJsPromise = null;
        throw error;
      });
  }
  return pdfJsPromise;
}

function messageFrom(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "";
}

/** Pure rotation math shared with buildPdf: absolute = base + planned delta. */
export function absoluteRotation(baseRotation: Rotation, plannedDelta: number): Rotation {
  return normalizeRotation(baseRotation + plannedDelta);
}

export interface CanvasSizeOptions {
  /** Maximum CSS width in pixels. */
  maxCssWidth: number;
  /** Optional maximum CSS height in pixels (used by the reader dialog). */
  maxCssHeight?: number;
  /** Window device pixel ratio; capped at 2 for the backing store. */
  devicePixelRatio?: number;
}

export interface CanvasSize {
  cssWidth: number;
  cssHeight: number;
  pixelWidth: number;
  pixelHeight: number;
  scale: number;
  rotation: Rotation;
  devicePixelRatio: number;
}

/**
 * Pure canvas sizing math. `pageWidth` and `pageHeight` are the unrotated page
 * dimensions. Rotation 90/270 swaps the aspect ratio, the CSS box fits the
 * requested width/height, and the backing store is scaled by the capped DPR.
 */
export function computeCanvasSize(
  pageWidth: number,
  pageHeight: number,
  rotation: Rotation,
  options: CanvasSizeOptions,
): CanvasSize {
  const safeWidth = Number.isFinite(pageWidth) && pageWidth > 0 ? pageWidth : 1;
  const safeHeight = Number.isFinite(pageHeight) && pageHeight > 0 ? pageHeight : 1;
  const normalized = normalizeRotation(rotation);
  const quarterTurn = normalized === 90 || normalized === 270;
  const rotatedWidth = quarterTurn ? safeHeight : safeWidth;
  const rotatedHeight = quarterTurn ? safeWidth : safeHeight;

  const requestedWidth =
    Number.isFinite(options.maxCssWidth) && options.maxCssWidth > 0
      ? options.maxCssWidth
      : rotatedWidth;
  const requestedHeight =
    options.maxCssHeight !== undefined &&
    Number.isFinite(options.maxCssHeight) &&
    options.maxCssHeight > 0
      ? options.maxCssHeight
      : undefined;

  const widthScale = requestedWidth / rotatedWidth;
  const heightScale = requestedHeight !== undefined ? requestedHeight / rotatedHeight : widthScale;
  const scale = Math.min(widthScale, heightScale);

  const cssWidth = Math.max(1, Math.round(rotatedWidth * scale));
  const cssHeight = Math.max(1, Math.round(rotatedHeight * scale));

  const rawDpr = options.devicePixelRatio;
  const dpr =
    typeof rawDpr === "number" && Number.isFinite(rawDpr) && rawDpr > 0
      ? Math.min(rawDpr, 2)
      : 1;

  const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
  const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));

  return {
    cssWidth,
    cssHeight,
    pixelWidth,
    pixelHeight,
    scale,
    rotation: normalized,
    devicePixelRatio: dpr,
  };
}

export interface PreviewWorkingPage {
  key: string;
  sourceIndex: number;
  baseRotation: Rotation;
  rotation: Rotation;
}

export interface PreviewWorkingFile {
  id: string;
  name: string;
  pages: readonly PreviewWorkingPage[];
}

export interface OutputPageRef {
  fileId: string;
  fileName: string;
  pageKey: string;
  sourceIndex: number;
  baseRotation: Rotation;
  rotationDelta: Rotation;
  rotation: Rotation;
  outputIndex: number;
}

/**
 * Flattens visible pages into the exact order buildPdf writes: files in the
 * order opened, pages in their current order inside each file, deleted pages
 * already absent from the list. Rotations are the final absolute values.
 */
export function buildOutputOrder(files: readonly PreviewWorkingFile[]): OutputPageRef[] {
  const order: OutputPageRef[] = [];
  for (const file of files) {
    for (const page of file.pages) {
      order.push({
        fileId: file.id,
        fileName: file.name,
        pageKey: page.key,
        sourceIndex: page.sourceIndex,
        baseRotation: page.baseRotation,
        rotationDelta: page.rotation,
        rotation: absoluteRotation(page.baseRotation, page.rotation),
        outputIndex: order.length,
      });
    }
  }
  return order;
}

export interface RenderPageRequest {
  canvas: HTMLCanvasElement;
  /** Zero-based page index inside the source file. */
  pageIndex: number;
  baseRotation: Rotation;
  plannedDelta: number;
  maxCssWidth: number;
  maxCssHeight?: number;
  devicePixelRatio?: number;
}

export interface RenderHandle {
  /** Never rejects; resolves with a typed outcome. */
  promise: Promise<PreviewRenderResult>;
  /** Cancels a queued or in-flight render; safe to call repeatedly. */
  cancel: () => void;
}

export interface PreviewDocument {
  renderPage: (request: RenderPageRequest) => RenderHandle;
  destroy: () => void;
  readonly destroyed: boolean;
}

const MAX_CONCURRENT_RENDERS = 2;

interface QueueEntry {
  cancelled: boolean;
  run: () => Promise<void>;
}

let activeRenders = 0;
const renderQueue: QueueEntry[] = [];

function pumpQueue(): void {
  while (activeRenders < MAX_CONCURRENT_RENDERS && renderQueue.length > 0) {
    const entry = renderQueue.shift();
    if (!entry || entry.cancelled) continue;
    activeRenders += 1;
    void entry
      .run()
      .catch(() => undefined)
      .finally(() => {
        activeRenders -= 1;
        pumpQueue();
      });
  }
}

function failure(reason: PreviewFailureReason, message: string): PreviewFailure {
  return { ok: false, reason, message };
}

export function createPreviewDocument(bytes: Uint8Array): PreviewDocument {
  let destroyed = false;
  let loadingTask: PdfLoadingTaskLike | null = null;
  let documentPromise: Promise<PreviewLoadResult> | null = null;
  const activeHandles = new Set<RenderHandle>();

  function ensureDocument(): Promise<PreviewLoadResult> {
    if (destroyed) {
      return Promise.resolve(failure("destroyed", "The preview was closed."));
    }
    if (!documentPromise) {
      documentPromise = (async (): Promise<PreviewLoadResult> => {
        let pdfjs: PdfJsModuleLike;
        try {
          pdfjs = await loadPdfJs();
        } catch {
          return failure(
            "load-failed",
            "The local preview renderer could not be loaded in this browser.",
          );
        }
        if (destroyed) return failure("destroyed", "The preview was closed.");

        try {
          // CRITICAL: pdfjs transfers or detaches the buffer it receives. A copy
          // is passed so the stored bytes stay intact for the pdf-lib build.
          const copy = bytes.slice();
          const task = pdfjs.getDocument({
            data: copy,
            verbosity: 0,
            isEvalSupported: false,
            disableFontFace: true,
            disableAutoFetch: true,
          });
          loadingTask = task;
          const document = await task.promise;
          if (destroyed) {
            try {
              await task.destroy();
            } catch (error) {
              void error;
            }
            return failure("destroyed", "The preview was closed.");
          }
          return { ok: true, document };
        } catch (error) {
          const detail = messageFrom(error);
          return failure(
            "load-failed",
            detail
              ? `The page could not be opened for preview: ${detail}`
              : "The page could not be opened for preview.",
          );
        }
      })();
    }
    return documentPromise;
  }

  function renderPage(request: RenderPageRequest): RenderHandle {
    let settled = false;
    let cancelled = false;
    let started = false;
    let renderTask: PdfRenderTaskLike | null = null;
    let entry: QueueEntry | null = null;
    let resolveOutcome: (result: PreviewRenderResult) => void = () => undefined;

    const promise = new Promise<PreviewRenderResult>((resolve) => {
      resolveOutcome = resolve;
    });

    const settle = (result: PreviewRenderResult) => {
      if (settled) return;
      settled = true;
      resolveOutcome(result);
    };

    const handle: RenderHandle = {
      promise,
      cancel: () => {
        if (cancelled) return;
        cancelled = true;
        if (entry) entry.cancelled = true;
        if (started && renderTask) {
          try {
            renderTask.cancel();
          } catch (error) {
            void error;
          }
        }
        settle(failure("cancelled", "The preview render was cancelled."));
      },
    };

    if (destroyed) {
      settle(failure("destroyed", "The preview was closed."));
      return handle;
    }

    entry = {
      cancelled: false,
      run: async () => {
        started = true;
        if (cancelled) {
          settle(failure("cancelled", "The preview render was cancelled."));
          return;
        }
        try {
          const loaded = await ensureDocument();
          if (!loaded.ok) {
            settle(loaded);
            return;
          }
          if (cancelled) {
            settle(failure("cancelled", "The preview render was cancelled."));
            return;
          }
          if (destroyed) {
            settle(failure("destroyed", "The preview was closed."));
            return;
          }

          const page = await loaded.document.getPage(request.pageIndex + 1);
          if (cancelled) {
            settle(failure("cancelled", "The preview render was cancelled."));
            return;
          }
          if (destroyed) {
            settle(failure("destroyed", "The preview was closed."));
            return;
          }

          const rotation = absoluteRotation(request.baseRotation, request.plannedDelta);
          const rawViewport = page.getViewport({ scale: 1, rotation: 0 });
          const size = computeCanvasSize(rawViewport.width, rawViewport.height, rotation, {
            maxCssWidth: request.maxCssWidth,
            maxCssHeight: request.maxCssHeight,
            devicePixelRatio:
              request.devicePixelRatio ??
              (typeof window !== "undefined" ? window.devicePixelRatio : 1),
          });

          const canvas = request.canvas;
          canvas.width = size.pixelWidth;
          canvas.height = size.pixelHeight;
          canvas.style.width = `${size.cssWidth}px`;
          canvas.style.height = `${size.cssHeight}px`;

          const viewport = page.getViewport({
            scale: size.scale * size.devicePixelRatio,
            rotation,
          });
          renderTask = page.render({ canvas, viewport });
          await renderTask.promise;
          renderTask = null;

          if (cancelled) {
            settle(failure("cancelled", "The preview render was cancelled."));
          } else if (destroyed) {
            settle(failure("destroyed", "The preview was closed."));
          } else {
            settle({ ok: true, size });
          }
        } catch (error) {
          renderTask = null;
          if (cancelled) {
            settle(failure("cancelled", "The preview render was cancelled."));
          } else if (destroyed) {
            settle(failure("destroyed", "The preview was closed."));
          } else {
            const detail = messageFrom(error);
            settle(
              failure(
                "render-failed",
                detail
                  ? `The page could not be rendered for preview: ${detail}`
                  : "The page could not be rendered for preview.",
              ),
            );
          }
        }
      },
    };

    activeHandles.add(handle);
    void promise.finally(() => {
      activeHandles.delete(handle);
    });
    renderQueue.push(entry);
    pumpQueue();
    return handle;
  }

  function destroy(): void {
    if (destroyed) return;
    destroyed = true;
    for (const handle of Array.from(activeHandles)) handle.cancel();
    activeHandles.clear();

    const task = loadingTask;
    loadingTask = null;
    documentPromise = null;
    if (task) {
      try {
        const pending = task.destroy();
        if (pending && typeof pending.catch === "function") {
          pending.catch(() => undefined);
        }
      } catch (error) {
        void error;
      }
    }
  }

  return {
    renderPage,
    destroy,
    get destroyed() {
      return destroyed;
    },
  };
}