export const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024;
export const MAX_ENTRIES = 2000;
export const MAX_PREVIEW_BYTES = 256 * 1024;
export const MAX_PREVIEW_DECOMPRESS_BYTES = 5 * 1024 * 1024;
export const MAX_DOWNLOAD_BYTES = 50 * 1024 * 1024;

export const BINARY_ENTRY_MESSAGE = "This entry looks binary and is not shown as text.";
export const EMPTY_ARCHIVE_MESSAGE = "Archive contains no entries.";
export const INVALID_ZIP_MESSAGE =
  "This file is not a valid ZIP archive, or it is damaged and could not be read.";
export const ENCRYPTED_ZIP_MESSAGE =
  "This ZIP archive is encrypted or password-protected. Encrypted archives are not supported here; remove the password and try again.";

export interface ZipEntryInfo {
  name: string;
  size: number;
  compressedSize: number;
  isDirectory: boolean;
  date: string | null;
}

export interface InspectZipOptions {
  maxBytes?: number;
  maxEntries?: number;
}

export interface InspectZipSuccess {
  status: "success";
  entries: ZipEntryInfo[];
  totalEntries: number;
  shownEntries: number;
  truncated: boolean;
  warnings: string[];
}

export interface InspectZipTooLarge {
  status: "too-large";
  byteLength: number;
  maxBytes: number;
}

export interface InspectZipInvalid {
  status: "invalid-zip";
  message: string;
}

export interface InspectZipEmptyInput {
  status: "empty-input";
}

export type InspectZipResult =
  | InspectZipSuccess
  | InspectZipTooLarge
  | InspectZipInvalid
  | InspectZipEmptyInput;

export interface ReadEntryOptions {
  maxPreviewBytes?: number;
  maxDecompressBytes?: number;
}

export interface ReadEntryText {
  status: "text";
  text: string;
  byteLength: number;
  truncated: boolean;
  warnings: string[];
}

export interface ReadEntryBinary {
  status: "binary";
  byteLength: number;
  message: typeof BINARY_ENTRY_MESSAGE;
}

export interface ReadEntryNotFound {
  status: "not-found";
}

export interface ReadEntryTooLarge {
  status: "too-large";
  byteLength: number;
}

export interface ReadEntryError {
  status: "error";
  message: string;
}

export type ReadEntryResult =
  | ReadEntryText
  | ReadEntryBinary
  | ReadEntryNotFound
  | ReadEntryTooLarge
  | ReadEntryError;

export interface ReadEntryBytesOptions {
  maxBytes?: number;
}

export interface ReadEntryBytesSuccess {
  status: "bytes";
  bytes: Uint8Array;
  byteLength: number;
  originalName: string;
  safeName: string;
}

export interface ReadEntryBytesTooLarge {
  status: "too-large";
  byteLength: number;
  maxBytes: number;
  message: string;
}

export type ReadEntryBytesResult =
  | ReadEntryBytesSuccess
  | ReadEntryNotFound
  | ReadEntryTooLarge
  | ReadEntryBytesTooLarge
  | ReadEntryError;
