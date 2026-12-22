import { describe, expect, it, vi } from "vitest";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import {
  MAX_PDF_BYTES,
  MAX_PDF_PAGES,
  assemblePageMarkdown,
  classifyLoadError,
  extractPdf,
  pageLimitError,
  sizeLimitError,
} from "../engine";

const encoder = new TextEncoder();

function bytesOf(value: string): Uint8Array {
  return encoder.encode(value);
}

async function twoPagePdf(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);

  const first = pdf.addPage([595, 842]);
  first.drawText("PDF to Markdown", { x: 72, y: 720, size: 18, font });
  first.drawText("First paragraph line one.", { x: 72, y: 690, size: 12, font });
  first.drawText("First paragraph line two.", { x: 72, y: 676, size: 12, font });

  const second = pdf.addPage([595, 842]);
  second.drawText("Second page title", { x: 72, y: 720, size: 18, font });
  second.drawText("Second page body.", { x: 72, y: 690, size: 12, font });

  return pdf.save();
}

async function imageOnlyPdf(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  page.drawRectangle({
    x: 72,
    y: 560,
    width: 240,
    height: 160,
    color: rgb(0.85, 0.85, 0.85),
  });
  page.drawLine({
    start: { x: 72, y: 500 },
    end: { x: 320, y: 500 },
    thickness: 2,
    color: rgb(0.2, 0.2, 0.2),
  });
  return pdf.save();
}

async function mixedPdf(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);

  const first = pdf.addPage([595, 842]);
  first.drawText("Page one has text.", { x: 72, y: 700, size: 12, font });

  const second = pdf.addPage([595, 842]);
  second.drawRectangle({
    x: 72,
    y: 500,
    width: 120,
    height: 120,
    color: rgb(0.9, 0.9, 0.9),
  });

  return pdf.save();
}

const EXPECTED_MARKDOWN =
  "PDF to Markdown\n\n" +
  "First paragraph line one.\nFirst paragraph line two.\n\n" +
  "Second page title\n\n" +
  "Second page body.";

describe("extractPdf with a text-layer PDF", () => {
  it("extracts both pages into deterministic Markdown", async () => {
    const result = await extractPdf(await twoPagePdf());

    expect(result.state).toBe("success");
    if (result.state !== "success") return;
    expect(result.markdown).toBe(EXPECTED_MARKDOWN);
    expect(result.error).toBeNull();
    expect(result.warnings).toEqual([]);
  });

  it("reports page counts and character totals", async () => {
    const result = await extractPdf(await twoPagePdf());

    expect(result.state).toBe("success");
    if (result.state !== "success") return;
    expect(result.pageCount).toBe(2);
    expect(result.extractedPageCount).toBe(2);
    expect(result.characterCount).toBe(102);
    expect(result.pages.map((page) => page.pageNumber)).toEqual([1, 2]);
    expect(result.pages[0].markdown).toBe(
      "PDF to Markdown\n\nFirst paragraph line one.\nFirst paragraph line two.",
    );
    expect(result.pages[1].markdown).toBe(
      "Second page title\n\nSecond page body.",
    );
  });

  it("reports per-page progress in reading order", async () => {
    const progress: Array<{ pageNumber: number; pageCount: number }> = [];

    const result = await extractPdf(await twoPagePdf(), {
      onProgress: (update) => progress.push(update),
    });

    expect(result.state).toBe("success");
    expect(progress).toEqual([
      { pageNumber: 1, pageCount: 2 },
      { pageNumber: 2, pageCount: 2 },
    ]);
  });

  it("accepts an ArrayBuffer input", async () => {
    const bytes = await twoPagePdf();
    const buffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;

    const result = await extractPdf(buffer);

    expect(result.state).toBe("success");
    if (result.state !== "success") return;
    expect(result.markdown).toBe(EXPECTED_MARKDOWN);
  });
});

describe("extractPdf with pages that have no text", () => {
  it("returns the no-text-layer state for an image-only PDF", async () => {
    const result = await extractPdf(await imageOnlyPdf());

    expect(result.state).toBe("no-text-layer");
    if (result.state !== "no-text-layer") return;
    expect(result.markdown).toBe("");
    expect(result.characterCount).toBe(0);
    expect(result.extractedPageCount).toBe(0);
    expect(result.pageCount).toBe(1);
    expect(result.error).toMatch(/No extractable text layer/);
    expect(result.warnings).toEqual(["Page 1 had no extractable text."]);
  });

  it("keeps text from readable pages and warns about empty pages", async () => {
    const result = await extractPdf(await mixedPdf());

    expect(result.state).toBe("success");
    if (result.state !== "success") return;
    expect(result.markdown).toBe("Page one has text.");
    expect(result.pageCount).toBe(2);
    expect(result.extractedPageCount).toBe(1);
    expect(result.warnings).toEqual(["Page 2 had no extractable text."]);
  });
});

describe("extractPdf limits", () => {
  it("returns too-large before parsing when the byte cap is exceeded", async () => {
    const bytes = await twoPagePdf();

    const result = await extractPdf(bytes, { maxBytes: 100 });

    expect(result.state).toBe("too-large");
    if (result.state !== "too-large") return;
    expect(result.byteLength).toBe(bytes.byteLength);
    expect(result.maxBytes).toBe(100);
    expect(result.characterCount).toBe(0);
    expect(result.error).toMatch(/above the/);
  });

  it("returns too-many-pages when the page cap is exceeded", async () => {
    const result = await extractPdf(await twoPagePdf(), { maxPages: 1 });

    expect(result.state).toBe("too-many-pages");
    if (result.state !== "too-many-pages") return;
    expect(result.pageCount).toBe(2);
    expect(result.maxPages).toBe(1);
    expect(result.error).toMatch(/page limit/);
  });

  it("enforces the default 25 MB size cap through the typed boundary", () => {
    expect(MAX_PDF_BYTES).toBe(26_214_400);
    expect(sizeLimitError(MAX_PDF_BYTES)).toBeNull();
    const error = sizeLimitError(MAX_PDF_BYTES + 1);
    expect(error).toMatch(/25\.0 MB/);
    expect(sizeLimitError(Number.NaN)).toMatch(/could not be determined/);
    expect(sizeLimitError(-1)).toMatch(/could not be determined/);
  });

  it("enforces the default 500 page cap", () => {
    expect(MAX_PDF_PAGES).toBe(500);
    expect(pageLimitError(500)).toBeNull();
    expect(pageLimitError(501)).toMatch(/501 pages/);
    expect(pageLimitError(501)).toMatch(/500 page limit/);
    expect(pageLimitError(0)).toMatch(/usable page count/);
  });
});

describe("extractPdf invalid input", () => {
  it("returns invalid for corrupt bytes", async () => {
    const result = await extractPdf(bytesOf("This is definitely not a PDF file."));

    expect(result.state).toBe("invalid");
    if (result.state !== "invalid") return;
    expect(result.pageCount).toBeNull();
    expect(result.error).toMatch(/not a valid PDF/);
  });

  it("returns invalid for empty bytes", async () => {
    const result = await extractPdf(new Uint8Array(0));

    expect(result.state).toBe("invalid");
    if (result.state !== "invalid") return;
    expect(result.error).toMatch(/empty/);
  });
});

describe("encrypted PDF handling", () => {
  it("classifies password exceptions as encrypted", () => {
    const passwordError = Object.assign(new Error("No password given"), {
      name: "PasswordException",
    });
    expect(classifyLoadError(passwordError)).toBe("encrypted");
    expect(classifyLoadError(new Error("The PDF is encrypted"))).toBe(
      "encrypted",
    );
    expect(classifyLoadError(new Error("Invalid PDF structure"))).toBe(
      "invalid",
    );
  });

  it("returns the encrypted state instead of a success", async () => {
    vi.resetModules();
    vi.doMock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
      GlobalWorkerOptions: { workerSrc: "" },
      getDocument: () => {
        throw Object.assign(new Error("No password given"), {
          name: "PasswordException",
        });
      },
    }));

    try {
      const engine = await import("../engine");
      const result = await engine.extractPdf(await twoPagePdf());

      expect(result.state).toBe("encrypted");
      if (result.state !== "encrypted") return;
      expect(result.pageCount).toBeNull();
      expect(result.error).toMatch(/password-protected or encrypted/);
      expect(result.error).toMatch(/not supported/);
    } finally {
      vi.doUnmock("pdfjs-dist/legacy/build/pdf.mjs");
      vi.resetModules();
    }
  });
});

describe("assemblePageMarkdown", () => {
  it("returns an empty assembly for decorative-only content", () => {
    expect(assemblePageMarkdown([])).toEqual({
      markdown: "",
      characterCount: 0,
    });
    expect(
      assemblePageMarkdown([{ type: "beginMarkedContent", tag: "Artifact" }]),
    ).toEqual({ markdown: "", characterCount: 0 });
  });

  it("orders items on the same baseline by horizontal position", () => {
    const assembly = assemblePageMarkdown([
      { str: "world", transform: [10, 0, 0, 10, 70, 700], height: 10 },
      { str: "Hello", transform: [10, 0, 0, 10, 10, 700], height: 10 },
    ]);

    expect(assembly.markdown).toBe("Hello world");
    expect(assembly.characterCount).toBe(11);
  });

  it("starts a new line at an end-of-line marker", () => {
    const assembly = assemblePageMarkdown([
      {
        str: "one",
        transform: [10, 0, 0, 10, 10, 700],
        height: 10,
        hasEOL: true,
      },
      { str: "two", transform: [10, 0, 0, 10, 10, 688], height: 10 },
    ]);

    expect(assembly.markdown).toBe("one\ntwo");
  });

  it("inserts a blank line across a wide vertical gap", () => {
    const assembly = assemblePageMarkdown([
      { str: "one", transform: [10, 0, 0, 10, 10, 700], height: 10 },
      { str: "two", transform: [10, 0, 0, 10, 10, 640], height: 10 },
    ]);

    expect(assembly.markdown).toBe("one\n\ntwo");
  });

  it("keeps embedded newlines from a single item", () => {
    const assembly = assemblePageMarkdown([
      { str: "alpha\nbeta", transform: [10, 0, 0, 10, 10, 700], height: 10 },
    ]);

    expect(assembly.markdown).toBe("alpha\nbeta");
    expect(assembly.characterCount).toBe(10);
  });

  it("does not join a sentence with a space before punctuation", () => {
    const assembly = assemblePageMarkdown([
      { str: "Hello", transform: [10, 0, 0, 10, 10, 700], height: 10 },
      { str: ", world", transform: [10, 0, 0, 10, 40, 700], height: 10 },
    ]);

    expect(assembly.markdown).toBe("Hello, world");
  });
});