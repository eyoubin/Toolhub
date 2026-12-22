import { describe, expect, it } from "vitest";
import {
  MAX_FILE_BYTES,
  MAX_FILES,
  MAX_TOTAL_PAGES,
  absoluteRotation,
  buildOutputOrder,
  buildPdf,
  checkFileCount,
  checkFileSize,
  checkTotalPages,
  computeCanvasSize,
  loadPdfFile,
  loadPdfFiles,
  normalizeRotation,
  type BuildPdfSource,
  type LoadedPdfFile,
  type OutputPageSpec,
  type Rotation,
} from "../engine";

type Size = [number, number];

async function makePdf(sizes: Size[], addDefaultPage = true): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  for (const [width, height] of sizes) doc.addPage([width, height]);
  return doc.save({ addDefaultPage });
}

function toSource(file: LoadedPdfFile): BuildPdfSource {
  return { id: file.id, name: file.name, bytes: file.bytes };
}

async function loadOne(id: string, sizes: Size[]): Promise<LoadedPdfFile> {
  const bytes = await makePdf(sizes);
  const result = await loadPdfFile({ id, name: `${id}.pdf`, size: bytes.byteLength, bytes });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(`fixture ${id} failed: ${result.message}`);
  return result.file;
}

async function reload(bytes: Uint8Array): Promise<import("pdf-lib").PDFDocument> {
  const { PDFDocument } = await import("pdf-lib");
  return PDFDocument.load(bytes);
}

function widths(doc: import("pdf-lib").PDFDocument): number[] {
  return doc.getPages().map((page) => page.getWidth());
}

function specs(file: LoadedPdfFile, order: number[], rotation: Rotation = 0): OutputPageSpec[] {
  return order.map((pageIndex) => ({ fileId: file.id, pageIndex, rotation }));
}

function latin1Decode(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("latin1");
}

function latin1Encode(text: string): Uint8Array {
  return new Uint8Array(Buffer.from(text, "latin1"));
}

/**
 * pdf-lib cannot write encrypted PDFs, so mark a generated PDF as encrypted by
 * adding an /Encrypt entry to the trailer the parser reads. The parser rejects
 * the document before it needs the encryption dictionary to be valid.
 */
function markEncrypted(bytes: Uint8Array): Uint8Array {
  const text = latin1Decode(bytes);
  const injected = text.replace(
    "/Size ",
    `/Encrypt << /Filter /Standard /V 1 /R 2 /O <${"0".repeat(64)}> /U <${"0".repeat(64)}> /P -4 >>\n/Size `,
  );
  expect(injected).not.toBe(text);
  return latin1Encode(injected);
}

describe("buildPdf merge, reorder, delete, and rotate", () => {
  it("merges files in file order with unique page sizes proving the order", async () => {
    const first = await loadOne("first", [
      [201, 401],
      [202, 402],
    ]);
    const second = await loadOne("second", [
      [301, 501],
      [302, 502],
      [303, 503],
    ]);

    const result = await buildPdf(
      [toSource(first), toSource(second)],
      [...specs(first, [0, 1]), ...specs(second, [0, 1, 2])],
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pageCount).toBe(5);

    const output = await reload(result.bytes);
    expect(output.getPageCount()).toBe(5);
    expect(widths(output)).toEqual([201, 202, 301, 302, 303]);
  });

  it("reorders pages within one file", async () => {
    const file = await loadOne("reorder", [
      [201, 301],
      [202, 302],
      [203, 303],
    ]);

    const result = await buildPdf([toSource(file)], specs(file, [2, 0, 1]));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const output = await reload(result.bytes);
    expect(widths(output)).toEqual([203, 201, 202]);
  });

  it("applies 90, 180, and 270 degree rotations to the copied pages", async () => {
    const file = await loadOne("rotate", [
      [201, 301],
      [202, 302],
      [203, 303],
    ]);

    const result = await buildPdf([toSource(file)], [
      { fileId: file.id, pageIndex: 0, rotation: 90 },
      { fileId: file.id, pageIndex: 1, rotation: 180 },
      { fileId: file.id, pageIndex: 2, rotation: 270 },
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const output = await reload(result.bytes);
    expect(output.getPages().map((page) => page.getRotation().angle)).toEqual([90, 180, 270]);
  });

  it("deletes pages by omitting them from the plan", async () => {
    const file = await loadOne("delete", [
      [201, 301],
      [202, 302],
      [203, 303],
    ]);

    const result = await buildPdf([toSource(file)], specs(file, [0, 2]));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const output = await reload(result.bytes);
    expect(output.getPageCount()).toBe(2);
    expect(widths(output)).toEqual([201, 203]);
  });

  it("rejects an empty page plan with a typed no-pages state", async () => {
    const result = await buildPdf([], []);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("no-pages");
  });

  it("reports a missing source file with a typed state", async () => {
    const result = await buildPdf([], [{ fileId: "gone", pageIndex: 0, rotation: 0 }]);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("unknown");
  });
});

describe("loadPdfFile and loadPdfFiles states", () => {
  it("returns page geometry and existing rotation for a valid PDF", async () => {
    const bytes = await makePdf([
      [200, 300],
      [201, 301],
    ]);
    const result = await loadPdfFile({ id: "valid", name: "valid.pdf", size: bytes.byteLength, bytes });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.file.pageCount).toBe(2);
    expect(result.file.pages.map((page) => page.width)).toEqual([200, 201]);
  });

  it("reports corrupt bytes as invalid-pdf", async () => {
    const bytes = new TextEncoder().encode("this is not a pdf");
    const result = await loadPdfFile({ id: "bad", name: "bad.pdf", size: bytes.byteLength, bytes });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("invalid-pdf");
    expect(result.fileName).toBe("bad.pdf");
  });

  it("reports a PDF with zero pages as invalid-pdf", async () => {
    const bytes = await makePdf([], false);
    const result = await loadPdfFile({ id: "empty", name: "empty.pdf", size: bytes.byteLength, bytes });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("invalid-pdf");
  });

  it("reports an encrypted PDF as encrypted, not as a generic failure", async () => {
    const bytes = markEncrypted(await makePdf([[200, 300]]));
    const result = await loadPdfFile({ id: "locked", name: "locked.pdf", size: bytes.byteLength, bytes });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("encrypted");
    expect(result.message).toMatch(/encrypted|password-protected/i);
    expect(result.fileName).toBe("locked.pdf");
  });

  it("returns the batch in order with an honest total page count", async () => {
    const first = await makePdf([
      [200, 300],
      [201, 301],
    ]);
    const second = await makePdf([[300, 400]]);

    const result = await loadPdfFiles([
      { id: "a", name: "a.pdf", size: first.byteLength, bytes: first },
      { id: "b", name: "b.pdf", size: second.byteLength, bytes: second },
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.files.map((file) => file.name)).toEqual(["a.pdf", "b.pdf"]);
    expect(result.totalPages).toBe(3);
  });
});

describe("hard caps", () => {
  it("allows up to 20 files and rejects the 21st", async () => {
    expect(checkFileCount(MAX_FILES)).toBeNull();
    expect(checkFileCount(MAX_FILES + 1)?.state).toBe("too-many-files");

    const inputs = Array.from({ length: MAX_FILES + 1 }, (_, index) => ({
      id: `file-${index}`,
      name: `file-${index}.pdf`,
      size: 1,
      bytes: new Uint8Array([1]),
    }));
    const result = await loadPdfFiles(inputs);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("too-many-files");
  });

  it("accepts exactly 20 files", async () => {
    const bytes = await makePdf([[20, 20]]);
    const inputs = Array.from({ length: MAX_FILES }, (_, index) => ({
      id: `max-${index}`,
      name: `max-${index}.pdf`,
      size: bytes.byteLength,
      bytes,
    }));

    const result = await loadPdfFiles(inputs);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.files).toHaveLength(MAX_FILES);
    expect(result.totalPages).toBe(MAX_FILES);
  });
  it("allows 25 MB per file and rejects anything larger without building a buffer", async () => {
    expect(checkFileSize(MAX_FILE_BYTES)).toBeNull();
    expect(checkFileSize(MAX_FILE_BYTES + 1)?.state).toBe("too-large");

    const result = await loadPdfFile({
      id: "large",
      name: "large.pdf",
      size: MAX_FILE_BYTES + 1,
      bytes: new Uint8Array([1]),
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("too-large");
    expect(result.message).toMatch(/25 MB/);
  });

  it("accepts exactly 500 total pages", async () => {
    const sizes = Array.from({ length: MAX_TOTAL_PAGES }, () => [20, 20] as Size);
    const bytes = await makePdf(sizes);

    const result = await loadPdfFiles([
      { id: "max", name: "max.pdf", size: bytes.byteLength, bytes },
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.totalPages).toBe(MAX_TOTAL_PAGES);
  });
  it("allows 500 total pages and rejects 501 with a typed state", async () => {
    expect(checkTotalPages(MAX_TOTAL_PAGES)).toBeNull();
    expect(checkTotalPages(MAX_TOTAL_PAGES + 1)?.state).toBe("too-many-pages");

    const sizes = Array.from({ length: MAX_TOTAL_PAGES + 1 }, () => [20, 20] as Size);
    const bytes = await makePdf(sizes);
    const result = await loadPdfFiles([
      { id: "big", name: "big.pdf", size: bytes.byteLength, bytes },
    ]);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state).toBe("too-many-pages");
    expect(result.fileName).toBe("big.pdf");
  });
});

describe("normalizeRotation", () => {
  it("normalizes negative and over-turned angles into 0/90/180/270", () => {
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(450)).toBe(90);
    expect(normalizeRotation(180)).toBe(180);
    expect(normalizeRotation(0)).toBe(0);
    expect(normalizeRotation(45)).toBe(0);
  });
});

describe("preview helpers", () => {
  it("computes absolute rotation by combining base rotation and planned delta", () => {
    expect(absoluteRotation(0, 0)).toBe(0);
    expect(absoluteRotation(90, 0)).toBe(90);
    expect(absoluteRotation(90, 90)).toBe(180);
    expect(absoluteRotation(270, 180)).toBe(90);
    expect(absoluteRotation(180, 270)).toBe(90);
    expect(absoluteRotation(270, 270)).toBe(180);
    expect(absoluteRotation(0, 360)).toBe(0);
    expect(absoluteRotation(90, -90)).toBe(0);
  });

  it("flattens current output order across files, reorders, and exclusions", () => {
    const files = [
      {
        id: "a",
        name: "a.pdf",
        pages: [
          { key: "a-2", sourceIndex: 2, baseRotation: 90 as Rotation, rotation: 90 as Rotation },
          { key: "a-0", sourceIndex: 0, baseRotation: 0 as Rotation, rotation: 0 as Rotation },
        ],
      },
      { id: "empty", name: "empty.pdf", pages: [] },
      {
        id: "b",
        name: "b.pdf",
        pages: [
          { key: "b-1", sourceIndex: 1, baseRotation: 270 as Rotation, rotation: 180 as Rotation },
        ],
      },
    ];

    const order = buildOutputOrder(files);

    expect(order.map((entry) => entry.pageKey)).toEqual(["a-2", "a-0", "b-1"]);
    expect(order.map((entry) => entry.fileId)).toEqual(["a", "a", "b"]);
    expect(order.map((entry) => entry.fileName)).toEqual(["a.pdf", "a.pdf", "b.pdf"]);
    expect(order.map((entry) => entry.sourceIndex)).toEqual([2, 0, 1]);
    expect(order.map((entry) => entry.outputIndex)).toEqual([0, 1, 2]);
    expect(order.map((entry) => entry.rotation)).toEqual([180, 0, 90]);
    expect(order.map((entry) => entry.baseRotation)).toEqual([90, 0, 270]);
    expect(order.map((entry) => entry.rotationDelta)).toEqual([90, 0, 180]);
  });

  it("sizes CSS and backing-store canvas dimensions with capped DPR", () => {
    const base = computeCanvasSize(612, 792, 0, { maxCssWidth: 112, devicePixelRatio: 1 });
    expect(base.cssWidth).toBe(112);
    expect(base.cssHeight).toBe(145);
    expect(base.pixelWidth).toBe(112);
    expect(base.pixelHeight).toBe(145);
    expect(base.rotation).toBe(0);

    const capped = computeCanvasSize(612, 792, 0, { maxCssWidth: 112, devicePixelRatio: 3 });
    expect(capped.devicePixelRatio).toBe(2);
    expect(capped.pixelWidth).toBe(224);
    expect(capped.pixelHeight).toBe(290);

    const fractional = computeCanvasSize(612, 792, 0, { maxCssWidth: 112, devicePixelRatio: 1.5 });
    expect(fractional.devicePixelRatio).toBe(1.5);
    expect(fractional.pixelWidth).toBe(168);

    const rotated = computeCanvasSize(612, 792, 90, { maxCssWidth: 112, devicePixelRatio: 1 });
    expect(rotated.rotation).toBe(90);
    expect(rotated.cssWidth).toBe(112);
    expect(rotated.cssHeight).toBe(87);

    const bounded = computeCanvasSize(600, 900, 0, {
      maxCssWidth: 760,
      maxCssHeight: 500,
      devicePixelRatio: 2,
    });
    expect(bounded.cssHeight).toBe(500);
    expect(bounded.cssWidth).toBe(333);
    expect(bounded.pixelWidth).toBe(666);
    expect(bounded.pixelHeight).toBe(1000);

    const fallback = computeCanvasSize(0, Number.NaN, 0, { maxCssWidth: 100, devicePixelRatio: 0 });
    expect(fallback.devicePixelRatio).toBe(1);
    expect(fallback.cssWidth).toBe(100);
    expect(fallback.cssHeight).toBe(100);
  });
});