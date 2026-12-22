/**
 * Local file hashing with Web Crypto.
 *
 * Hashing is whole-file: callers read the entire file into memory (capped at
 * MAX_FILE_BYTES, 100 MB) and pass the bytes to computeHashes. Web Crypto
 * subtle.digest has no incremental API, so there is no streaming path and peak
 * memory is roughly the file size plus a small digest buffer. Nothing in this
 * module uses the network.
 */

export const MAX_FILE_BYTES = 100 * 1024 * 1024;

export type HashAlgorithm = "SHA-256" | "SHA-512" | "SHA-1";

export const ALGORITHMS: readonly HashAlgorithm[] = ["SHA-256", "SHA-512", "SHA-1"];

export const DEFAULT_ALGORITHMS: readonly HashAlgorithm[] = ["SHA-256", "SHA-512"];

export interface HashResult {
  algorithm: HashAlgorithm;
  hex: string;
  base64: string;
}

export type CompareStatus = "match" | "mismatch" | "invalid-expected" | "empty-expected";

export interface CompareResult {
  status: CompareStatus;
  expectedNormalized: string;
  actual: string;
}

export class HashError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HashError";
  }
}

const HEX = "0123456789abcdef";
const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) {
    out += HEX.charAt((byte >> 4) & 0x0f) + HEX.charAt(byte & 0x0f);
  }
  return out;
}

function toBase64(bytes: Uint8Array): string {
  let out = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const b0 = bytes[index] ?? 0;
    const b1 = bytes[index + 1];
    const b2 = bytes[index + 2];
    const triple = (b0 << 16) | ((b1 ?? 0) << 8) | (b2 ?? 0);
    out += BASE64_ALPHABET.charAt((triple >> 18) & 0x3f);
    out += BASE64_ALPHABET.charAt((triple >> 12) & 0x3f);
    out += b1 === undefined ? "=" : BASE64_ALPHABET.charAt((triple >> 6) & 0x3f);
    out += b2 === undefined ? "=" : BASE64_ALPHABET.charAt(triple & 0x3f);
  }
  return out;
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

export function checkFileSize(byteLength: number, maxBytes: number = MAX_FILE_BYTES): string | null {
  if (!Number.isFinite(byteLength) || byteLength < 0) {
    return "Could not determine the file size.";
  }
  if (byteLength > maxBytes) {
    return `File is ${formatBytes(byteLength)}. Hashing is capped at ${formatBytes(maxBytes)} because the whole file is read into memory at once.`;
  }
  return null;
}

export function normalizeExpected(input: string): string {
  let value = input.trim().toLowerCase().replace(/\s+/g, "");
  const prefixes = ["sha256:", "sha512:", "sha1:", "0x"];
  let stripping = true;
  while (stripping) {
    stripping = false;
    for (const prefix of prefixes) {
      if (value.startsWith(prefix)) {
        value = value.slice(prefix.length);
        stripping = true;
        break;
      }
    }
  }
  if (value.length === 0) return "";
  return /^[0-9a-f]+$/.test(value) ? value : "";
}

export function compareHash(expected: string, actualHex: string): CompareResult {
  const actual = actualHex.trim().toLowerCase();
  if (expected.trim().length === 0) {
    return { status: "empty-expected", expectedNormalized: "", actual };
  }
  const expectedNormalized = normalizeExpected(expected);
  if (expectedNormalized.length === 0) {
    return { status: "invalid-expected", expectedNormalized: "", actual };
  }
  // Plain string equality is intentional: this runs locally on non-secret
  // checksums in a UI, so constant-time comparison is not needed.
  const status: CompareStatus = expectedNormalized === actual ? "match" : "mismatch";
  return { status, expectedNormalized, actual };
}

export async function computeHashes(
  bytes: ArrayBuffer | Uint8Array,
  algorithms: HashAlgorithm[],
): Promise<HashResult[]> {
  if (algorithms.length === 0) {
    throw new HashError("Select at least one hash algorithm.");
  }
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new HashError("Web Crypto is not available in this browser.");
  }
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const results: HashResult[] = [];
  for (const algorithm of algorithms) {
    let digestBuffer: ArrayBuffer;
    try {
      digestBuffer = await subtle.digest(algorithm, data as BufferSource);
    } catch (caught) {
      const detail = caught instanceof Error ? caught.message : "Web Crypto failed.";
      throw new HashError(`Could not compute ${algorithm}: ${detail}`);
    }
    const digestBytes = new Uint8Array(digestBuffer);
    results.push({ algorithm, hex: toHex(digestBytes), base64: toBase64(digestBytes) });
  }
  return results;
}
