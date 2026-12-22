import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import {
  BINARY_ENTRY_MESSAGE,
  EMPTY_ARCHIVE_MESSAGE,
  MAX_ARCHIVE_BYTES,
  MAX_ENTRIES,
  MAX_PREVIEW_BYTES,
  inspectZip,
  readEntry,
  readEntryBytes,
  sanitizeEntryName,
} from "../engine";

interface FixtureEntry {
  name: string;
  content?: string | Uint8Array;
  dir?: boolean;
  date?: Date;
}

async function buildZip(
  entries: FixtureEntry[],
  compression: "STORE" | "DEFLATE" = "STORE",
): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const entry of entries) {
    if (entry.dir) {
      zip.folder(entry.name.replace(/\/$/, ""));
      continue;
    }
    zip.file(entry.name, entry.content ?? "", {
      createFolders: false,
      compression,
      ...(entry.date ? { date: entry.date } : {}),
    });
  }
  return zip.generateAsync({ type: "uint8array", compression });
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

const README_TEXT = "Hello ZIP!\n";
const NESTED_TEXT = "nested note";
const BINARY_BYTES = new Uint8Array([0x00, 0x01, 0x02, 0xfe, 0xff]);

async function sampleZip(): Promise<Uint8Array> {
  return buildZip([
    { name: "docs/", dir: true },
    { name: "docs/readme.txt", content: README_TEXT, date: new Date("2024-01-02T03:04:06Z") },
    { name: "nested/deep/note.txt", content: NESTED_TEXT },
    { name: "data/blob.bin", content: BINARY_BYTES },
  ]);
}

describe("limits", () => {
  it("exposes the documented caps", () => {
    expect(MAX_ARCHIVE_BYTES).toBe(50 * 1024 * 1024);
    expect(MAX_ENTRIES).toBe(2000);
    expect(MAX_PREVIEW_BYTES).toBe(256 * 1024);
  });
});

describe("inspectZip", () => {
  it("lists entries in archive order with sizes, flags, and dates", async () => {
    const bytes = await sampleZip();
    const result = await inspectZip(bytes);
    expect(result.status).toBe("success");
    if (result.status !== "success") return;

    expect(result.totalEntries).toBe(4);
    expect(result.shownEntries).toBe(4);
    expect(result.truncated).toBe(false);
    expect(result.warnings).toEqual([]);
    expect(result.entries.map((entry) => entry.name)).toEqual([
      "docs/",
      "docs/readme.txt",
      "nested/deep/note.txt",
      "data/blob.bin",
    ]);

    const dir = result.entries[0];
    expect(dir).toMatchObject({
      name: "docs/",
      size: 0,
      compressedSize: 0,
      isDirectory: true,
    });
    expect(dir?.date === null || typeof dir?.date === "string").toBe(true);

    const readme = result.entries[1];
    expect(readme).toMatchObject({
      name: "docs/readme.txt",
      size: 11,
      compressedSize: 11,
      isDirectory: false,
    });
    expect(readme?.date).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const nested = result.entries[2];
    const nestedLength = new TextEncoder().encode(NESTED_TEXT).byteLength;
    expect(nested).toMatchObject({
      name: "nested/deep/note.txt",
      size: nestedLength,
      compressedSize: nestedLength,
      isDirectory: false,
    });

    const blob = result.entries[3];
    expect(blob).toMatchObject({
      name: "data/blob.bin",
      size: BINARY_BYTES.byteLength,
      compressedSize: BINARY_BYTES.byteLength,
      isDirectory: false,
    });
    expect(typeof blob?.date).toBe("string");
  });

  it("accepts ArrayBuffer input", async () => {
    const bytes = await sampleZip();
    const result = await inspectZip(toArrayBuffer(bytes));
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.totalEntries).toBe(4);
  });

  it("returns empty-input for zero bytes", async () => {
    expect(await inspectZip(new Uint8Array(0))).toEqual({ status: "empty-input" });
    expect(await inspectZip(new ArrayBuffer(0))).toEqual({ status: "empty-input" });
  });

  it("returns too-large using the maxBytes override", async () => {
    const bytes = await sampleZip();
    const result = await inspectZip(bytes, { maxBytes: bytes.byteLength - 1 });
    expect(result).toEqual({
      status: "too-large",
      byteLength: bytes.byteLength,
      maxBytes: bytes.byteLength - 1,
    });
  });

  it("returns invalid-zip with a message for non-zip bytes", async () => {
    const result = await inspectZip(new TextEncoder().encode("definitely not a zip archive"));
    expect(result.status).toBe("invalid-zip");
    if (result.status !== "invalid-zip") return;
    expect(result.message.toLowerCase()).toContain("zip");
    expect(result.message.length).toBeGreaterThan(10);
  });

  it("returns an explanatory invalid-zip message for encrypted archives", async () => {
    const bytes = await buildZip([{ name: "secret.txt", content: "hidden" }]);
    const encrypted = new Uint8Array(bytes);
    for (let index = 0; index < encrypted.length - 4; index += 1) {
      if (
        encrypted[index] === 0x50 &&
        encrypted[index + 1] === 0x4b &&
        encrypted[index + 2] === 0x01 &&
        encrypted[index + 3] === 0x02
      ) {
        encrypted[index + 8] = (encrypted[index + 8] ?? 0) | 0x01;
        break;
      }
    }
    const result = await inspectZip(encrypted);
    expect(result.status).toBe("invalid-zip");
    if (result.status !== "invalid-zip") return;
    expect(result.message.toLowerCase()).toMatch(/encrypt|password/);
  });

  it("returns success with a warning for an empty archive", async () => {
    const bytes = await new JSZip().generateAsync({ type: "uint8array" });
    const result = await inspectZip(bytes);
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.entries).toEqual([]);
    expect(result.totalEntries).toBe(0);
    expect(result.shownEntries).toBe(0);
    expect(result.truncated).toBe(false);
    expect(result.warnings).toContain(EMPTY_ARCHIVE_MESSAGE);
  });

  it("truncates the entry list at maxEntries and warns with the true total", async () => {
    const entries = Array.from({ length: 5 }, (_, index) => ({
      name: `file-${index}.txt`,
      content: `content ${index}`,
    }));
    const bytes = await buildZip(entries);
    const result = await inspectZip(bytes, { maxEntries: 3 });
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.shownEntries).toBe(3);
    expect(result.totalEntries).toBe(5);
    expect(result.truncated).toBe(true);
    expect(result.entries.map((entry) => entry.name)).toEqual([
      "file-0.txt",
      "file-1.txt",
      "file-2.txt",
    ]);
    const warning = result.warnings.join(" ");
    expect(warning).toContain("5");
    expect(warning).toContain("entries");
    expect(warning).toContain("3");
  });

  it("reports smaller compressed sizes for deflated entries", async () => {
    const content = "compress me ".repeat(100);
    const bytes = await buildZip([{ name: "repeat.txt", content }], "DEFLATE");
    const result = await inspectZip(bytes);
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    const entry = result.entries[0];
    expect(entry?.size).toBe(content.length);
    expect(entry?.compressedSize).toBeGreaterThan(0);
    expect(entry?.compressedSize).toBeLessThan(entry?.size ?? 0);
  });
});

describe("readEntry", () => {
  it("returns exact text for a small text entry", async () => {
    const bytes = await sampleZip();
    const result = await readEntry(bytes, "docs/readme.txt");
    expect(result).toEqual({
      status: "text",
      text: README_TEXT,
      byteLength: 11,
      truncated: false,
      warnings: [],
    });
  });

  it("truncates text previews at maxPreviewBytes", async () => {
    const text = "A".repeat(100);
    const bytes = await buildZip([{ name: "long.txt", content: text }]);
    const result = await readEntry(bytes, "long.txt", { maxPreviewBytes: 32 });
    expect(result.status).toBe("text");
    if (result.status !== "text") return;
    expect(result.text).toBe("A".repeat(32));
    expect(result.byteLength).toBe(100);
    expect(result.truncated).toBe(true);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatch(/truncat/i);
  });

  it("uses the 256 KB default preview cap", async () => {
    const text = "D".repeat(MAX_PREVIEW_BYTES + 100);
    const bytes = await buildZip([{ name: "big.txt", content: text }]);
    const result = await readEntry(bytes, "big.txt");
    expect(result.status).toBe("text");
    if (result.status !== "text") return;
    expect(result.byteLength).toBe(text.length);
    expect(result.text.length).toBe(MAX_PREVIEW_BYTES);
    expect(result.truncated).toBe(true);
  });

  it("flags binary entries by extension and by NUL bytes", async () => {
    const bytes = await sampleZip();
    const byExtension = await readEntry(bytes, "data/blob.bin");
    expect(byExtension).toEqual({
      status: "binary",
      byteLength: BINARY_BYTES.byteLength,
      message: BINARY_ENTRY_MESSAGE,
    });

    const nulZip = await buildZip([
      { name: "raw.txt", content: new Uint8Array([0x41, 0x00, 0x42]) },
    ]);
    const byNul = await readEntry(nulZip, "raw.txt");
    expect(byNul).toEqual({
      status: "binary",
      byteLength: 3,
      message: BINARY_ENTRY_MESSAGE,
    });
  });

  it("flags invalid UTF-8 bytes without NUL as binary", async () => {
    const junk = new Uint8Array([0xff, 0xfe, 0xfd, 0xfc, 0xfb, 0xfa]);
    const bytes = await buildZip([{ name: "junk.txt", content: junk }]);
    const result = await readEntry(bytes, "junk.txt");
    expect(result).toEqual({
      status: "binary",
      byteLength: junk.byteLength,
      message: BINARY_ENTRY_MESSAGE,
    });
  });

  it("returns not-found for an unknown entry", async () => {
    const bytes = await sampleZip();
    expect(await readEntry(bytes, "missing.txt")).toEqual({ status: "not-found" });
  });

  it("returns too-large without decompressing entries above the safety limit", async () => {
    const bytes = await buildZip([{ name: "big.txt", content: "B".repeat(100) }]);
    const result = await readEntry(bytes, "big.txt", {
      maxPreviewBytes: 16,
      maxDecompressBytes: 50,
    });
    expect(result).toEqual({ status: "too-large", byteLength: 100 });
  });

  it("returns too-large for an entry above the default 5 MB safety limit", async () => {
    const size = 5 * 1024 * 1024 + 1;
    const bytes = await buildZip([{ name: "huge.txt", content: "C".repeat(size) }]);
    const result = await readEntry(bytes, "huge.txt");
    expect(result).toEqual({ status: "too-large", byteLength: size });
  });

  it("returns an error when asked to preview a folder entry", async () => {
    const bytes = await sampleZip();
    const result = await readEntry(bytes, "docs/");
    expect(result.status).toBe("error");
    if (result.status !== "error") return;
    expect(result.message.toLowerCase()).toContain("folder");
  });

  it("returns an error for invalid archive bytes", async () => {
    const result = await readEntry(new TextEncoder().encode("nope"), "a.txt");
    expect(result.status).toBe("error");
    if (result.status !== "error") return;
    expect(result.message.toLowerCase()).toContain("zip");
  });
});

describe("readEntryBytes", () => {
  it("returns raw bytes and a sanitized download name", async () => {
    const bytes = await sampleZip();
    const result = await readEntryBytes(bytes, "docs/readme.txt");
    expect(result.status).toBe("bytes");
    if (result.status !== "bytes") return;
    expect(result.byteLength).toBe(11);
    expect(Array.from(result.bytes)).toEqual(
      Array.from(new TextEncoder().encode(README_TEXT)),
    );
    expect(result.safeName).toBe("readme.txt");
    expect(result.originalName).toBe("docs/readme.txt");
  });

  it("sanitizes backslash traversal names for download", async () => {
    const bytes = await buildZip([{ name: "..\\..\\evil.txt", content: "x" }]);
    const inspected = await inspectZip(bytes);
    expect(inspected.status).toBe("success");
    if (inspected.status !== "success") return;
    expect(inspected.entries[0]?.name).toBe("..\\..\\evil.txt");
    const result = await readEntryBytes(bytes, "..\\..\\evil.txt");
    expect(result.status).toBe("bytes");
    if (result.status !== "bytes") return;
    expect(result.safeName).toBe("evil.txt");
  });

  it("returns not-found for an unknown entry", async () => {
    const bytes = await sampleZip();
    expect(await readEntryBytes(bytes, "missing.txt")).toEqual({ status: "not-found" });
  });
});

describe("sanitizeEntryName", () => {
  it("strips traversal prefixes and path separators", () => {
    expect(sanitizeEntryName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeEntryName("..\\..\\windows\\evil.exe")).toBe("evil.exe");
    expect(sanitizeEntryName("folder/sub/report.txt")).toBe("report.txt");
    expect(sanitizeEntryName("C:\\temp\\data.csv")).toBe("data.csv");
  });

  it("removes embedded double dots, control chars, and outer spaces", () => {
    expect(sanitizeEntryName("a..b.txt")).toBe("ab.txt");
    const controls = `bad${String.fromCharCode(0)}na${String.fromCharCode(7)}me${String.fromCharCode(127)}.txt`;
    expect(sanitizeEntryName(controls)).toBe("badname.txt");
    expect(sanitizeEntryName("  spaced.txt  ")).toBe("spaced.txt");
  });

  it("falls back to entry.bin for empty or unusable names", () => {
    expect(sanitizeEntryName("")).toBe("entry.bin");
    expect(sanitizeEntryName("dir/")).toBe("entry.bin");
    expect(sanitizeEntryName("..")).toBe("entry.bin");
    expect(sanitizeEntryName("...")).toBe("entry.bin");
    expect(sanitizeEntryName(`${String.fromCharCode(0)}${String.fromCharCode(1)}`)).toBe(
      "entry.bin",
    );
  });
});
