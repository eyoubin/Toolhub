/** Shared types and hard limits for the on-device PDF Page Toolkit engine. */

export const MAX_FILES = 20;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_TOTAL_PAGES = 500;

/**
 * Explicit states the workspace can report. Every failure path maps to one of
 * these so the UI never has to guess between "encrypted", "corrupt", and a
 * generic failure.
 */
export type PdfErrorState =
  | "too-many-files"
  | "too-large"
  | "too-many-pages"
  | "encrypted"
  | "invalid-pdf"
  | "no-pages"
  | "unknown";

export type Rotation = 0 | 90 | 180 | 270;

export interface PdfFailure {
  ok: false;
  state: PdfErrorState;
  message: string;
  fileName?: string;
}

export interface PdfPageInfo {
  /** Zero-based page index inside the source file. */
  index: number;
  width: number;
  height: number;
  /** Rotation already present on the source page, normalized to 0/90/180/270. */
  rotation: Rotation;
}

export interface PdfFileInput {
  id: string;
  name: string;
  size: number;
  bytes: Uint8Array;
}

export interface LoadedPdfFile {
  id: string;
  name: string;
  size: number;
  bytes: Uint8Array;
  pageCount: number;
  pages: PdfPageInfo[];
}

export type LoadFileResult = { ok: true; file: LoadedPdfFile } | PdfFailure;

export type LoadFilesResult =
  | { ok: true; files: LoadedPdfFile[]; totalPages: number }
  | PdfFailure;

export interface BuildPdfSource {
  id: string;
  name: string;
  bytes: Uint8Array;
}

export interface OutputPageSpec {
  fileId: string;
  /** Zero-based source page index. */
  pageIndex: number;
  /** Absolute final rotation to write onto the copied page. */
  rotation: Rotation;
}

export type BuildPdfResult =
  | { ok: true; bytes: Uint8Array; pageCount: number }
  | PdfFailure;

export function failure(
  state: PdfErrorState,
  message: string,
  fileName?: string,
): PdfFailure {
  return fileName ? { ok: false, state, message, fileName } : { ok: false, state, message };
}

/** Normalizes any PDF rotation angle into the 0/90/180/270 turn set. */
export function normalizeRotation(angle: number): Rotation {
  const value = ((Math.round(angle) % 360) + 360) % 360;
  if (value === 90 || value === 180 || value === 270) return value;
  return 0;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "unknown size";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

/** Returns a typed failure when the working set exceeds the file-count cap. */
export function checkFileCount(count: number): PdfFailure | null {
  if (count <= MAX_FILES) return null;
  return failure(
    "too-many-files",
    `This workspace merges up to ${MAX_FILES} PDFs at a time. You selected ${count}. Remove files or work in smaller batches.`,
  );
}

/** Returns a typed failure when a single file exceeds the 25 MB cap. */
export function checkFileSize(size: number): PdfFailure | null {
  if (!Number.isFinite(size) || size < 0) {
    return failure("too-large", "The file size could not be determined, so it was not opened.");
  }
  if (size <= MAX_FILE_BYTES) return null;
  return failure(
    "too-large",
    `This PDF is ${formatBytes(size)}. The limit is ${formatBytes(MAX_FILE_BYTES)} per file. Split or compress it before opening it here.`,
  );
}

/** Returns a typed failure when the combined page count exceeds the cap. */
export function checkTotalPages(pages: number): PdfFailure | null {
  if (pages <= MAX_TOTAL_PAGES) return null;
  return failure(
    "too-many-pages",
    `The working set would grow to ${pages} pages. The limit is ${MAX_TOTAL_PAGES} total pages across all opened PDFs.`,
  );
}