import { assemblePageMarkdown } from "./markdown";
import {
  EMPTY_FILE_MESSAGE,
  ENCRYPTED_PDF_MESSAGE,
  INVALID_PDF_MESSAGE,
  MAX_PDF_BYTES,
  MAX_PDF_PAGES,
  NO_TEXT_LAYER_MESSAGE,
  classifyLoadError,
  invalidResult,
  pageLimitError,
  sizeLimitError,
  type ExtractPdfOptions,
  type PdfExtractionResult,
  type PdfPageMarkdown,
} from "./types";

interface PdfTextContentLike {
  items?: unknown[];
}

interface PdfPageProxyLike {
  getTextContent: () => Promise<PdfTextContentLike>;
  cleanup?: () => void;
}

interface PdfDocumentProxyLike {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfPageProxyLike>;
}

interface PdfLoadingTaskLike {
  promise: Promise<PdfDocumentProxyLike>;
  destroy: () => Promise<void>;
}

interface PdfJsModuleLike {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (params: Record<string, unknown>) => PdfLoadingTaskLike;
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

function copyBytes(input: ArrayBuffer | Uint8Array): Uint8Array {
  if (input instanceof Uint8Array) return input.slice();
  return new Uint8Array(input.slice(0));
}

function messageFrom(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "";
}

async function destroyTask(task: PdfLoadingTaskLike | null): Promise<void> {
  if (!task) return;
  try {
    await task.destroy();
  } catch (error) {
    void error;
  }
}

export async function extractPdf(
  input: ArrayBuffer | Uint8Array,
  options: ExtractPdfOptions = {},
): Promise<PdfExtractionResult> {
  const maxBytes = options.maxBytes ?? MAX_PDF_BYTES;
  const maxPages = options.maxPages ?? MAX_PDF_PAGES;

  let bytes: Uint8Array;
  try {
    bytes = copyBytes(input);
  } catch {
    return invalidResult("The selected file could not be read as PDF bytes.");
  }

  if (bytes.byteLength === 0) return invalidResult(EMPTY_FILE_MESSAGE);

  const sizeError = sizeLimitError(bytes.byteLength, maxBytes);
  if (sizeError) {
    return {
      state: "too-large",
      error: sizeError,
      byteLength: bytes.byteLength,
      maxBytes,
      pageCount: null,
      extractedPageCount: 0,
      characterCount: 0,
      warnings: [],
    };
  }

  let pdfjs: PdfJsModuleLike;
  try {
    pdfjs = await loadPdfJs();
  } catch {
    return invalidResult(
      "The local PDF parser could not be loaded in this browser. Reload the page and try again.",
    );
  }

  let task: PdfLoadingTaskLike | null = null;
  try {
    task = pdfjs.getDocument({
      data: bytes,
      verbosity: 0,
      isEvalSupported: false,
      useWorkerFetch: false,
      disableFontFace: true,
      disableAutoFetch: true,
    });
    const documentProxy = await task.promise;
    const pageCount = documentProxy.numPages;

    if (!Number.isInteger(pageCount) || pageCount < 1) {
      return invalidResult("The PDF does not report a usable page count.", pageCount);
    }

    const pageError = pageLimitError(pageCount, maxPages);
    if (pageError) {
      return {
        state: "too-many-pages",
        error: pageError,
        pageCount,
        maxPages,
        extractedPageCount: 0,
        characterCount: 0,
        warnings: [],
      };
    }

    const pages: PdfPageMarkdown[] = [];
    const warnings: string[] = [];
    const failedPages = new Set<number>();

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      try {
        const page = await documentProxy.getPage(pageNumber);
        const content = await page.getTextContent();
        const assembly = assemblePageMarkdown(content.items ?? []);
        pages.push({
          pageNumber,
          markdown: assembly.markdown,
          characterCount: assembly.characterCount,
        });
        if (assembly.characterCount === 0) {
          warnings.push(`Page ${pageNumber} had no extractable text.`);
        }
        page.cleanup?.();
      } catch {
        failedPages.add(pageNumber);
        pages.push({ pageNumber, markdown: "", characterCount: 0 });
        warnings.push(`Page ${pageNumber} could not be read and produced no text.`);
      }

      if (options.onProgress) {
        options.onProgress({ pageNumber, pageCount });
      }
    }

    const characterCount = pages.reduce(
      (total, page) => total + page.characterCount,
      0,
    );
    const extractedPageCount = pages.filter(
      (page) => page.characterCount > 0,
    ).length;

    if (failedPages.size === pageCount) {
      return invalidResult(
        "None of the pages could be read. The PDF may be damaged or use an unsupported structure.",
        pageCount,
      );
    }

    if (characterCount === 0 || extractedPageCount === 0) {
      return {
        state: "no-text-layer",
        error: NO_TEXT_LAYER_MESSAGE,
        pageCount,
        extractedPageCount: 0,
        characterCount: 0,
        warnings,
        markdown: "",
        pages,
      };
    }

    const markdown = pages
      .map((page) => page.markdown)
      .filter((pageMarkdown) => pageMarkdown !== "")
      .join("\n\n");

    return {
      state: "success",
      error: null,
      pageCount,
      extractedPageCount,
      characterCount,
      warnings,
      markdown,
      pages,
    };
  } catch (error) {
    if (classifyLoadError(error) === "encrypted") {
      return {
        state: "encrypted",
        error: ENCRYPTED_PDF_MESSAGE,
        pageCount: null,
        extractedPageCount: 0,
        characterCount: 0,
        warnings: [],
      };
    }
    return invalidResult(
      messageFrom(error) === ""
        ? INVALID_PDF_MESSAGE
        : "This file is not a valid PDF, or it is damaged and could not be parsed.",
    );
  } finally {
    await destroyTask(task);
  }
}