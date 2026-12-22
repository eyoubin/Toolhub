import {
  BINARY_ENTRY_MESSAGE,
  EMPTY_ARCHIVE_MESSAGE,
  ENCRYPTED_ZIP_MESSAGE,
  INVALID_ZIP_MESSAGE,
  MAX_ARCHIVE_BYTES,
  MAX_DOWNLOAD_BYTES,
  MAX_ENTRIES,
  MAX_PREVIEW_BYTES,
  MAX_PREVIEW_DECOMPRESS_BYTES,
  type InspectZipOptions,
  type InspectZipResult,
  type ReadEntryBinary,
  type ReadEntryBytesOptions,
  type ReadEntryBytesResult,
  type ReadEntryBytesTooLarge,
  type ReadEntryOptions,
  type ReadEntryResult,
  type ReadEntryText,
  type ReadEntryTooLarge,
  type ZipEntryInfo,
} from "./types";

export {
  MAX_ARCHIVE_BYTES,
  MAX_ENTRIES,
  MAX_PREVIEW_BYTES,
  MAX_PREVIEW_DECOMPRESS_BYTES,
  MAX_DOWNLOAD_BYTES,
  BINARY_ENTRY_MESSAGE,
  EMPTY_ARCHIVE_MESSAGE,
  INVALID_ZIP_MESSAGE,
  ENCRYPTED_ZIP_MESSAGE,
} from "./types";

interface JSZipEntryData {
  compressedSize?: number;
  uncompressedSize?: number;
}

interface JSZipEntryLike {
  name: string;
  dir: boolean;
  date: Date;
  async(type: "uint8array"): Promise<Uint8Array>;
  _data?: JSZipEntryData;
}

interface JSZipInstanceLike {
  files: Record<string, JSZipEntryLike>;
}

const BINARY_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "bmp",
  "ico",
  "tif",
  "tiff",
  "avif",
  "pdf",
  "zip",
  "gz",
  "tgz",
  "bz2",
  "xz",
  "7z",
  "rar",
  "zst",
  "tar",
  "exe",
  "dll",
  "so",
  "dylib",
  "bin",
  "class",
  "jar",
  "war",
  "ear",
  "mp3",
  "mp4",
  "m4a",
  "mov",
  "avi",
  "mkv",
  "webm",
  "wav",
  "ogg",
  "flac",
  "aac",
  "woff",
  "woff2",
  "ttf",
  "otf",
  "eot",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "odt",
  "ods",
  "odp",
  "psd",
  "wasm",
  "o",
  "pyc",
  "sqlite",
  "db",
  "iso",
  "dmg",
  "apk",
  "ipa",
  "epub",
]);

function toSourceBytes(bytes: ArrayBuffer | Uint8Array): Uint8Array {
  if (bytes instanceof Uint8Array) return bytes;
  return new Uint8Array(bytes);
}

function copyBytes(source: Uint8Array): Uint8Array {
  const copy = new Uint8Array(source.byteLength);
  copy.set(source);
  return copy;
}

async function loadArchive(source: Uint8Array): Promise<JSZipInstanceLike> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(copyBytes(source));
  return zip;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unknown size";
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

function rawErrorMessage(caught: unknown): string {
  if (caught instanceof Error) return caught.message;
  if (typeof caught === "string") return caught;
  return "";
}

function describeZipError(caught: unknown): string {
  const message = rawErrorMessage(caught).toLowerCase();
  if (message.includes("encrypt") || message.includes("password")) {
    return ENCRYPTED_ZIP_MESSAGE;
  }
  return INVALID_ZIP_MESSAGE;
}

function entryReadError(caught: unknown): string {
  const message = rawErrorMessage(caught);
  if (/encrypt|password/i.test(message)) return ENCRYPTED_ZIP_MESSAGE;
  if (!message) return "Could not read this entry.";
  return `Could not read this entry: ${message}`;
}

function numericSize(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return value;
}

function entrySize(entry: JSZipEntryLike): number {
  return numericSize(entry._data?.uncompressedSize) ?? 0;
}

function entryCompressedSize(entry: JSZipEntryLike): number {
  return numericSize(entry._data?.compressedSize) ?? 0;
}

function entryDate(entry: JSZipEntryLike): string | null {
  if (!(entry.date instanceof Date)) return null;
  const time = entry.date.getTime();
  if (Number.isNaN(time)) return null;
  return entry.date.toISOString();
}

function toEntryInfo(entry: JSZipEntryLike): ZipEntryInfo {
  return {
    name: entry.name,
    size: entrySize(entry),
    compressedSize: entryCompressedSize(entry),
    isDirectory: Boolean(entry.dir),
    date: entryDate(entry),
  };
}

function findEntry(zip: JSZipInstanceLike, entryName: string): JSZipEntryLike | undefined {
  if (!Object.prototype.hasOwnProperty.call(zip.files, entryName)) return undefined;
  return zip.files[entryName];
}

function entryExtension(name: string): string {
  const base = name.replace(/\\/g, "/").split("/").pop() ?? name;
  const dot = base.lastIndexOf(".");
  if (dot <= 0 || dot === base.length - 1) return "";
  return base.slice(dot + 1).toLowerCase();
}

function looksBinary(data: Uint8Array): boolean {
  if (data.byteLength === 0) return false;
  for (let index = 0; index < data.byteLength; index += 1) {
    if (data[index] === 0) return true;
  }
  const strictDecoder = new TextDecoder("utf-8", { fatal: true });
  try {
    strictDecoder.decode(data);
    return false;
  } catch {
    // Fall through to the invalid UTF-8 ratio check.
  }
  const loose = new TextDecoder("utf-8", { fatal: false }).decode(data);
  if (loose.length === 0) return true;
  let replacements = 0;
  for (let index = 0; index < loose.length; index += 1) {
    if (loose.charCodeAt(index) === 0xfffd) replacements += 1;
  }
  return replacements / loose.length > 0.05;
}

function isBinaryEntry(name: string, data: Uint8Array): boolean {
  if (BINARY_EXTENSIONS.has(entryExtension(name))) return true;
  return looksBinary(data);
}

function previewTooLarge(byteLength: number): ReadEntryTooLarge {
  return { status: "too-large", byteLength };
}

export function sanitizeEntryName(name: string): string {
  const segments = name.replace(/\\/g, "/").split("/");
  const base = segments[segments.length - 1] ?? "";
  let cleaned = "";
  for (let index = 0; index < base.length; index += 1) {
    const code = base.charCodeAt(index);
    const isControl =
      code < 0x20 || code === 0x7f || (code >= 0x80 && code <= 0x9f);
    if (isControl) continue;
    cleaned += base[index];
  }
  while (cleaned.includes("..")) {
    cleaned = cleaned.replace("..", "");
  }
  cleaned = cleaned.trim();
  if (cleaned.length === 0 || cleaned === ".") return "entry.bin";
  return cleaned;
}

export async function inspectZip(
  bytes: ArrayBuffer | Uint8Array,
  options: InspectZipOptions = {},
): Promise<InspectZipResult> {
  const maxBytes = options.maxBytes ?? MAX_ARCHIVE_BYTES;
  const maxEntries = options.maxEntries ?? MAX_ENTRIES;
  const source = toSourceBytes(bytes);
  const byteLength = source.byteLength;
  if (byteLength === 0) return { status: "empty-input" };
  if (byteLength > maxBytes) {
    return { status: "too-large", byteLength, maxBytes };
  }

  let zip: JSZipInstanceLike;
  try {
    zip = await loadArchive(source);
  } catch (caught) {
    return { status: "invalid-zip", message: describeZipError(caught) };
  }

  const files = Object.values(zip.files);
  const totalEntries = files.length;
  const allEntries = files.map(toEntryInfo);
  const entryLimit =
    Number.isFinite(maxEntries) && maxEntries >= 0 ? Math.floor(maxEntries) : MAX_ENTRIES;
  const entries = allEntries.slice(0, entryLimit);
  const shownEntries = entries.length;
  const truncated = totalEntries > shownEntries;
  const warnings: string[] = [];
  if (totalEntries === 0) warnings.push(EMPTY_ARCHIVE_MESSAGE);
  if (truncated) {
    warnings.push(
      `Archive contains ${totalEntries.toLocaleString("en-US")} entries; showing the first ${shownEntries.toLocaleString("en-US")}.`,
    );
  }
  return {
    status: "success",
    entries,
    totalEntries,
    shownEntries,
    truncated,
    warnings,
  };
}

export async function readEntry(
  bytes: ArrayBuffer | Uint8Array,
  entryName: string,
  options: ReadEntryOptions = {},
): Promise<ReadEntryResult> {
  const maxPreviewBytes = options.maxPreviewBytes ?? MAX_PREVIEW_BYTES;
  const maxDecompressBytes = options.maxDecompressBytes ?? MAX_PREVIEW_DECOMPRESS_BYTES;
  const source = toSourceBytes(bytes);
  if (source.byteLength === 0) {
    return { status: "error", message: "The archive is empty; there is no entry to read." };
  }

  let zip: JSZipInstanceLike;
  try {
    zip = await loadArchive(source);
  } catch (caught) {
    return { status: "error", message: describeZipError(caught) };
  }

  const entry = findEntry(zip, entryName);
  if (!entry) return { status: "not-found" };
  if (entry.dir) {
    return {
      status: "error",
      message: "This entry is a folder and has no file content to read.",
    };
  }

  const declaredSize = numericSize(entry._data?.uncompressedSize);
  if (declaredSize !== null && declaredSize > maxDecompressBytes) {
    return previewTooLarge(declaredSize);
  }

  let data: Uint8Array;
  try {
    data = await entry.async("uint8array");
  } catch (caught) {
    return { status: "error", message: entryReadError(caught) };
  }
  if (data.byteLength > maxDecompressBytes) {
    return previewTooLarge(data.byteLength);
  }
  if (isBinaryEntry(entryName, data)) {
    const binary: ReadEntryBinary = {
      status: "binary",
      byteLength: data.byteLength,
      message: BINARY_ENTRY_MESSAGE,
    };
    return binary;
  }

  const truncated = data.byteLength > maxPreviewBytes;
  const previewBytes = truncated ? data.subarray(0, maxPreviewBytes) : data;
  const text = new TextDecoder("utf-8", { fatal: false }).decode(previewBytes);
  const warnings: string[] = [];
  if (truncated) {
    warnings.push(`Preview truncated to the first ${formatBytes(maxPreviewBytes)} of this entry.`);
  }
  const result: ReadEntryText = {
    status: "text",
    text,
    byteLength: data.byteLength,
    truncated,
    warnings,
  };
  return result;
}

function entryBytesTooLarge(byteLength: number, maxBytes: number): ReadEntryBytesTooLarge {
  return {
    status: "too-large",
    byteLength,
    maxBytes,
    message: `This entry is ${formatBytes(byteLength)} (${byteLength.toLocaleString("en-US")} bytes), above the ${formatBytes(maxBytes)} limit for entry download.`,
  };
}

export async function readEntryBytes(
  bytes: ArrayBuffer | Uint8Array,
  entryName: string,
  options: ReadEntryBytesOptions = {},
): Promise<ReadEntryBytesResult> {
  const maxBytes = options.maxBytes ?? MAX_DOWNLOAD_BYTES;
  const source = toSourceBytes(bytes);
  if (source.byteLength === 0) {
    return { status: "error", message: "The archive is empty; there is no entry to read." };
  }

  let zip: JSZipInstanceLike;
  try {
    zip = await loadArchive(source);
  } catch (caught) {
    return { status: "error", message: describeZipError(caught) };
  }

  const entry = findEntry(zip, entryName);
  if (!entry) return { status: "not-found" };
  if (entry.dir) {
    return {
      status: "error",
      message: "This entry is a folder and has no file content to download.",
    };
  }

  const declaredSize = numericSize(entry._data?.uncompressedSize);
  if (declaredSize !== null && declaredSize > maxBytes) {
    return entryBytesTooLarge(declaredSize, maxBytes);
  }

  let data: Uint8Array;
  try {
    data = await entry.async("uint8array");
  } catch (caught) {
    return { status: "error", message: entryReadError(caught) };
  }
  if (data.byteLength > maxBytes) {
    return entryBytesTooLarge(data.byteLength, maxBytes);
  }

  return {
    status: "bytes",
    bytes: data,
    byteLength: data.byteLength,
    originalName: entryName,
    safeName: sanitizeEntryName(entryName),
  };
}
