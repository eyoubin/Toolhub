/**
 * On-device PDF page engine.
 *
 * pdf-lib is loaded only through a dynamic import inside this module so the
 * library never enters the catalog, registry, manifest, or the page's initial
 * client graph. Nothing here performs network I/O or logs file contents.
 */

import {
  MAX_TOTAL_PAGES,
  checkFileCount,
  checkFileSize,
  checkTotalPages,
  failure,
  normalizeRotation,
  type BuildPdfResult,
  type BuildPdfSource,
  type LoadedPdfFile,
  type LoadFileResult,
  type LoadFilesResult,
  type OutputPageSpec,
  type PdfFailure,
  type PdfFileInput,
  type PdfPageInfo,
  type Rotation,
} from "./types";

export * from "./types";
export * from "./render";

interface PdfLib {
  PDFDocument: typeof import("pdf-lib").PDFDocument;
  degrees: typeof import("pdf-lib").degrees;
}

async function loadPdfLib(): Promise<PdfLib | null> {
  try {
    const lib = await import("pdf-lib");
    return { PDFDocument: lib.PDFDocument, degrees: lib.degrees };
  } catch {
    return null;
  }
}

function describeLoadError(error: unknown, fileName: string): PdfFailure {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/encrypted/i.test(message)) {
    return failure(
      "encrypted",
      `${fileName} is encrypted or password-protected. Unlock it or export a decrypted copy before opening it here; this workspace cannot remove PDF passwords.`,
      fileName,
    );
  }
  return failure(
    "invalid-pdf",
    `${fileName} could not be read as a PDF. The file may be corrupt, incomplete, or not a PDF.`,
    fileName,
  );
}

/** Reads page geometry and existing rotation for one already-loaded document. */
function readPageInfo(doc: import("pdf-lib").PDFDocument): PdfPageInfo[] {
  return doc.getPages().map((page, index) => {
    const { width, height } = page.getSize();
    return {
      index,
      width,
      height,
      rotation: normalizeRotation(page.getRotation().angle),
    };
  });
}

/**
 * Loads one PDF and enforces the per-file size cap.
 *
 * The source bytes are returned unchanged so a later build can re-open the
 * document. This loader does not parse page text; local previews are
 * rasterized separately by render.ts from a copy of the stored bytes.
 */
export async function loadPdfFile(input: PdfFileInput): Promise<LoadFileResult> {
  const size = Number.isFinite(input.size) ? input.size : input.bytes.byteLength;
  const sizeError = checkFileSize(size);
  if (sizeError) return { ...sizeError, fileName: input.name };

  const lib = await loadPdfLib();
  if (!lib) {
    return failure(
      "unknown",
      "The local PDF engine could not be loaded in this browser. Reload the page and try again.",
      input.name,
    );
  }

  try {
    const doc = await lib.PDFDocument.load(input.bytes);
    const pageCount = doc.getPageCount();
    if (pageCount === 0) {
      return failure("invalid-pdf", `${input.name} contains no pages.`, input.name);
    }
    return {
      ok: true,
      file: {
        id: input.id,
        name: input.name,
        size,
        bytes: input.bytes,
        pageCount,
        pages: readPageInfo(doc),
      },
    };
  } catch (error) {
    return describeLoadError(error, input.name);
  }
}

/**
 * Loads a batch of PDFs in order and enforces the 20-file and 500-page caps.
 *
 * The batch is atomic: the caller receives either every loaded file or one
 * typed failure. Nothing is silently truncated.
 */
export async function loadPdfFiles(inputs: PdfFileInput[]): Promise<LoadFilesResult> {
  if (inputs.length === 0) {
    return failure("no-pages", "Open at least one PDF file to begin.");
  }

  const countError = checkFileCount(inputs.length);
  if (countError) return countError;

  const files: LoadedPdfFile[] = [];
  let totalPages = 0;

  for (const input of inputs) {
    const result = await loadPdfFile(input);
    if (!result.ok) return result;

    const nextTotal = totalPages + result.file.pageCount;
    const pageError = checkTotalPages(nextTotal);
    if (pageError) return { ...pageError, fileName: input.name };

    files.push(result.file);
    totalPages = nextTotal;
  }

  return { ok: true, files, totalPages };
}

/**
 * Builds one output PDF from the supplied page order.
 *
 * pdf-lib copies each page's content and resources as it handles them. Forms,
 * interactive links, annotations, JavaScript, and attachments may not survive
 * the save; the UI discloses the same limitation. The output is rebuilt
 * with pdf-lib and page content is not flattened. Local previews are the
 * only rasterized output: render.ts draws a copy of the source bytes to a
 * canvas, and nothing is uploaded.
 */
export async function buildPdf(
  sources: BuildPdfSource[],
  pageOrder: OutputPageSpec[],
): Promise<BuildPdfResult> {
  if (pageOrder.length === 0) {
    return failure("no-pages", "Keep at least one page before building the PDF.");
  }
  if (pageOrder.length > MAX_TOTAL_PAGES) {
    return failure(
      "too-many-pages",
      `The output would contain ${pageOrder.length} pages. The limit is ${MAX_TOTAL_PAGES} pages.`,
    );
  }

  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const lib = await loadPdfLib();
  if (!lib) {
    return failure(
      "unknown",
      "The local PDF engine could not be loaded in this browser. Reload the page and try again.",
    );
  }

  const loadedByFile = new Map<string, import("pdf-lib").PDFDocument>();

  try {
    const output = await lib.PDFDocument.create();

    for (const spec of pageOrder) {
      const source = sourceById.get(spec.fileId);
      if (!source) {
        return failure(
          "unknown",
          "A page points to a PDF that is no longer open. Reopen the file and try again.",
        );
      }

      let doc = loadedByFile.get(spec.fileId);
      if (!doc) {
        try {
          doc = await lib.PDFDocument.load(source.bytes);
        } catch (error) {
          return describeLoadError(error, source.name);
        }
        loadedByFile.set(spec.fileId, doc);
      }

      const pageCount = doc.getPageCount();
      if (spec.pageIndex < 0 || spec.pageIndex >= pageCount) {
        return failure(
          "invalid-pdf",
          `Page ${spec.pageIndex + 1} is no longer available in ${source.name}. Reopen the file and try again.`,
          source.name,
        );
      }

      const [copied] = await output.copyPages(doc, [spec.pageIndex]);
      const rotation: Rotation = normalizeRotation(spec.rotation);
      copied.setRotation(lib.degrees(rotation));
      output.addPage(copied);
    }

    const bytes = await output.save();
    return { ok: true, bytes, pageCount: pageOrder.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error ?? "");
    return failure(
      "unknown",
      `The PDF could not be built in this browser${message ? `: ${message}` : "."}`,
    );
  }
}