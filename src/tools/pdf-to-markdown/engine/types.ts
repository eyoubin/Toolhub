export const MAX_PDF_BYTES = 25 * 1024 * 1024;
export const MAX_PDF_PAGES = 500;

export const ENCRYPTED_PDF_MESSAGE =
  "This PDF is password-protected or encrypted. Encrypted PDFs are not supported here; remove the password and open the file again.";
export const INVALID_PDF_MESSAGE =
  "This file is not a valid PDF, or it is damaged and could not be parsed.";
export const NO_TEXT_LAYER_MESSAGE =
  "No extractable text layer was found. This PDF is most likely scanned images, and OCR is not supported, so there is nothing to convert.";
export const EMPTY_FILE_MESSAGE =
  "The selected file is empty; there is no PDF content to read.";

export type PdfExtractionState =
  | "success"
  | "no-text-layer"
  | "too-large"
  | "too-many-pages"
  | "encrypted"
  | "invalid";

export interface PdfPageMarkdown {
  pageNumber: number;
  markdown: string;
  characterCount: number;
}

export interface PdfExtractionStats {
  pageCount: number | null;
  extractedPageCount: number;
  characterCount: number;
  warnings: string[];
}

export interface PdfExtractionSuccess extends PdfExtractionStats {
  state: "success";
  pageCount: number;
  error: null;
  markdown: string;
  pages: PdfPageMarkdown[];
}

export interface PdfExtractionNoTextLayer extends PdfExtractionStats {
  state: "no-text-layer";
  pageCount: number;
  error: string;
  markdown: string;
  pages: PdfPageMarkdown[];
}

export interface PdfExtractionTooLarge extends PdfExtractionStats {
  state: "too-large";
  error: string;
  byteLength: number;
  maxBytes: number;
}

export interface PdfExtractionTooManyPages extends PdfExtractionStats {
  state: "too-many-pages";
  pageCount: number;
  error: string;
  maxPages: number;
}

export interface PdfExtractionEncrypted extends PdfExtractionStats {
  state: "encrypted";
  error: string;
}

export interface PdfExtractionInvalid extends PdfExtractionStats {
  state: "invalid";
  error: string;
}

export type PdfExtractionResult =
  | PdfExtractionSuccess
  | PdfExtractionNoTextLayer
  | PdfExtractionTooLarge
  | PdfExtractionTooManyPages
  | PdfExtractionEncrypted
  | PdfExtractionInvalid;

export interface PdfExtractionProgress {
  pageNumber: number;
  pageCount: number;
}

export interface ExtractPdfOptions {
  maxBytes?: number;
  maxPages?: number;
  onProgress?: (progress: PdfExtractionProgress) => void;
}

export type PdfLoadErrorKind = "encrypted" | "invalid";

function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "";
}

export function classifyLoadError(error: unknown): PdfLoadErrorKind {
  const name =
    typeof error === "object" && error !== null && "name" in error
      ? String((error as { name?: unknown }).name ?? "")
      : "";
  if (name === "PasswordException") return "encrypted";
  const message = describeError(error).toLowerCase();
  if (message.includes("password") || message.includes("encrypted")) {
    return "encrypted";
  }
  return "invalid";
}

export function sizeLimitError(
  byteLength: number,
  maxBytes: number = MAX_PDF_BYTES,
): string | null {
  if (!Number.isFinite(byteLength) || byteLength < 0) {
    return "The PDF size could not be determined.";
  }
  if (byteLength > maxBytes) {
    const sizeMb = (byteLength / (1024 * 1024)).toFixed(1);
    const limitMb = (maxBytes / (1024 * 1024)).toFixed(1);
    return `This PDF is ${sizeMb} MB, above the ${limitMb} MB limit. Nothing was parsed; split the document and try again.`;
  }
  return null;
}

export function pageLimitError(
  pageCount: number,
  maxPages: number = MAX_PDF_PAGES,
): string | null {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    return "The PDF does not report a usable page count.";
  }
  if (pageCount > maxPages) {
    return `This PDF has ${pageCount.toLocaleString("en-US")} pages, above the ${maxPages.toLocaleString("en-US")} page limit. Nothing was extracted; split the document and try again.`;
  }
  return null;
}

export function invalidResult(
  error: string = INVALID_PDF_MESSAGE,
  pageCount: number | null = null,
): PdfExtractionInvalid {
  return {
    state: "invalid",
    error,
    pageCount,
    extractedPageCount: 0,
    characterCount: 0,
    warnings: [],
  };
}
