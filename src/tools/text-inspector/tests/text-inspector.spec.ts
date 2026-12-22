import { describe, expect, it } from "vitest";
import {
  analyzeText,
  MAX_INPUT_BYTES,
  MAX_INVISIBLE_LIST,
  WORDS_PER_MINUTE,
  WORDS_PER_MINUTE_SPEAKING,
  type TextInspectResult,
} from "../engine";

function expectSuccess(result: TextInspectResult) {
  expect(result.state).toBe("success");
  if (result.state !== "success") {
    throw new Error("Expected a success result");
  }
  return result;
}

describe("text inspector engine constants", () => {
  it("exposes the documented limits and rates", () => {
    expect(MAX_INPUT_BYTES).toBe(2 * 1024 * 1024);
    expect(MAX_INVISIBLE_LIST).toBe(100);
    expect(WORDS_PER_MINUTE).toBe(200);
    expect(WORDS_PER_MINUTE_SPEAKING).toBe(130);
  });
});

describe("empty and oversized input", () => {
  it("returns empty-input for empty or whitespace-only input", () => {
    expect(analyzeText("")).toEqual({ state: "empty-input" });
    expect(analyzeText("   \n\t\r\n  ")).toEqual({ state: "empty-input" });
    expect(analyzeText("\u00A0\u2003")).toEqual({ state: "empty-input" });
  });

  it("returns too-large using the maxBytes override", () => {
    expect(analyzeText("hello world", { maxBytes: 10 })).toEqual({
      state: "too-large",
      byteLength: 11,
      maxBytes: 10,
    });
    expect(analyzeText("hi", { maxBytes: 2 }).state).toBe("success");
    expect(analyzeText("hi!", { maxBytes: 2 })).toEqual({
      state: "too-large",
      byteLength: 3,
      maxBytes: 2,
    });
  });

  it("measures the cap in UTF-8 bytes rather than code units", () => {
    expect(analyzeText("\u00E9", { maxBytes: 1 })).toEqual({
      state: "too-large",
      byteLength: 2,
      maxBytes: 1,
    });
  });

  it("returns too-large for a string above the default 2 MB cap", () => {
    const input = "a".repeat(MAX_INPUT_BYTES + 1);
    expect(analyzeText(input)).toEqual({
      state: "too-large",
      byteLength: MAX_INPUT_BYTES + 1,
      maxBytes: MAX_INPUT_BYTES,
    });
  });
});

describe("ASCII sample counts", () => {
  const sample = "Hello world. hello world!\n\nSecond line.";

  it("computes exact counts, averages, and timing", () => {
    const result = expectSuccess(analyzeText(sample));

    expect(result.counts).toEqual({
      codePoints: 39,
      codeUnits: 39,
      graphemes: 39,
      words: 6,
      uniqueWords: 5,
      sentences: 3,
      lines: 3,
      paragraphs: 2,
      bytesUtf8: 39,
      longestWordChars: 6,
      longestLineChars: 25,
      avgWordLength: 5.5,
    });
    expect(result.timing).toEqual({
      readingMinutes: 6 / 200,
      speakingMinutes: 6 / 130,
    });
  });

  it("reports whitespace with empty invisible and Unicode findings", () => {
    const result = expectSuccess(analyzeText(sample));

    expect(result.whitespace).toEqual({
      spaces: 4,
      tabs: 0,
      newlines: 2,
      crlf: 0,
      carriageReturns: 0,
      otherWhitespace: 0,
    });
    expect(result.invisible).toEqual({
      total: 0,
      occurrences: [],
      byCategory: {},
      truncated: false,
    });
    expect(result.unicode).toEqual({
      nonAsciiCount: 0,
      isNfc: true,
      nfcDiffers: false,
      nfdDiffers: false,
    });
  });

  it("excludes pure punctuation tokens and keeps zero timing for them", () => {
    const result = expectSuccess(analyzeText("!!!"));
    expect(result.counts).toEqual({
      codePoints: 3,
      codeUnits: 3,
      graphemes: 3,
      words: 0,
      uniqueWords: 0,
      sentences: 0,
      lines: 1,
      paragraphs: 1,
      bytesUtf8: 3,
      longestWordChars: 0,
      longestLineChars: 3,
      avgWordLength: 0,
    });
    expect(result.timing).toEqual({ readingMinutes: 0, speakingMinutes: 0 });
    expect(result.whitespace).toEqual({
      spaces: 0,
      tabs: 0,
      newlines: 0,
      crlf: 0,
      carriageReturns: 0,
      otherWhitespace: 0,
    });
  });

  it("rounds average word length to two decimals", () => {
    const result = expectSuccess(analyzeText("aa bbb ccccc"));
    expect(result.counts.words).toBe(3);
    expect(result.counts.avgWordLength).toBe(3.33);
  });
});

describe("Unicode code points, code units, graphemes, and bytes", () => {
  it("distinguishes code points, code units, and graphemes for emoji, CJK, and combining marks", () => {
    const sample = "A\u{1F600}\u6F22e\u0301";
    const result = expectSuccess(analyzeText(sample));

    expect(result.counts).toEqual({
      codePoints: 5,
      codeUnits: 6,
      graphemes: 4,
      words: 1,
      uniqueWords: 1,
      sentences: 1,
      lines: 1,
      paragraphs: 1,
      bytesUtf8: 11,
      longestWordChars: 5,
      longestLineChars: 5,
      avgWordLength: 5,
    });
    expect(result.unicode).toEqual({
      nonAsciiCount: 3,
      isNfc: false,
      nfcDiffers: true,
      nfdDiffers: false,
    });
  });

  it("counts multibyte UTF-8 bytes for accented and symbol characters", () => {
    const result = expectSuccess(analyzeText("caf\u00E9 \u20AC"));

    expect(result.counts).toEqual({
      codePoints: 6,
      codeUnits: 6,
      graphemes: 6,
      words: 1,
      uniqueWords: 1,
      sentences: 1,
      lines: 1,
      paragraphs: 1,
      bytesUtf8: 9,
      longestWordChars: 4,
      longestLineChars: 6,
      avgWordLength: 4,
    });
    expect(result.whitespace.spaces).toBe(1);
    expect(result.unicode).toEqual({
      nonAsciiCount: 2,
      isNfc: true,
      nfcDiffers: false,
      nfdDiffers: true,
    });
  });

  it("counts non-ASCII code points across scripts and emoji", () => {
    const result = expectSuccess(analyzeText("abc\u00E9\u6F22\u{1F600}"));
    expect(result.counts.codePoints).toBe(6);
    expect(result.counts.codeUnits).toBe(7);
    expect(result.counts.bytesUtf8).toBe(12);
    expect(result.unicode.nonAsciiCount).toBe(3);
  });

  it("reports NFC and NFD normalization differences", () => {
    const decomposed = expectSuccess(analyzeText("e\u0301"));
    expect(decomposed.counts).toEqual({
      codePoints: 2,
      codeUnits: 2,
      graphemes: 1,
      words: 1,
      uniqueWords: 1,
      sentences: 1,
      lines: 1,
      paragraphs: 1,
      bytesUtf8: 3,
      longestWordChars: 2,
      longestLineChars: 2,
      avgWordLength: 2,
    });
    expect(decomposed.unicode).toEqual({
      nonAsciiCount: 1,
      isNfc: false,
      nfcDiffers: true,
      nfdDiffers: false,
    });

    const composed = expectSuccess(analyzeText("\u00E9"));
    expect(composed.counts).toEqual({
      codePoints: 1,
      codeUnits: 1,
      graphemes: 1,
      words: 1,
      uniqueWords: 1,
      sentences: 1,
      lines: 1,
      paragraphs: 1,
      bytesUtf8: 2,
      longestWordChars: 1,
      longestLineChars: 1,
      avgWordLength: 1,
    });
    expect(composed.unicode).toEqual({
      nonAsciiCount: 1,
      isNfc: true,
      nfcDiffers: false,
      nfdDiffers: true,
    });
  });
});

describe("lines, paragraphs, and whitespace", () => {
  it("handles CRLF, lone CR, and LF line breaks", () => {
    const result = expectSuccess(analyzeText("one\r\ntwo\r\n\r\nthree\rfour"));

    expect(result.counts).toEqual({
      codePoints: 22,
      codeUnits: 22,
      graphemes: 19,
      words: 4,
      uniqueWords: 4,
      sentences: 1,
      lines: 5,
      paragraphs: 2,
      bytesUtf8: 22,
      longestWordChars: 5,
      longestLineChars: 5,
      avgWordLength: 3.75,
    });
    expect(result.whitespace).toEqual({
      spaces: 0,
      tabs: 0,
      newlines: 4,
      crlf: 3,
      carriageReturns: 4,
      otherWhitespace: 0,
    });
    expect(result.invisible.total).toBe(0);
  });

  it("breaks down spaces, tabs, newlines, and other Unicode whitespace", () => {
    const sample = "a b\tc\r\nd\u00A0e\u2003f\u3000g";
    const result = expectSuccess(analyzeText(sample));

    expect(result.counts).toEqual({
      codePoints: 14,
      codeUnits: 14,
      graphemes: 13,
      words: 7,
      uniqueWords: 7,
      sentences: 1,
      lines: 2,
      paragraphs: 1,
      bytesUtf8: 19,
      longestWordChars: 1,
      longestLineChars: 7,
      avgWordLength: 1,
    });
    expect(result.whitespace).toEqual({
      spaces: 1,
      tabs: 1,
      newlines: 1,
      crlf: 1,
      carriageReturns: 1,
      otherWhitespace: 3,
    });
    expect(result.invisible).toEqual({
      total: 3,
      occurrences: [
        {
          index: 8,
          codeUnitIndex: 8,
          codePoint: "U+00A0",
          char: "\u00A0",
          category: "space",
          label: "NO-BREAK SPACE",
          line: 2,
          column: 2,
        },
        {
          index: 10,
          codeUnitIndex: 10,
          codePoint: "U+2003",
          char: "\u2003",
          category: "space",
          label: "EM SPACE",
          line: 2,
          column: 4,
        },
        {
          index: 12,
          codeUnitIndex: 12,
          codePoint: "U+3000",
          char: "\u3000",
          category: "space",
          label: "IDEOGRAPHIC SPACE",
          line: 2,
          column: 6,
        },
      ],
      byCategory: { space: 3 },
      truncated: false,
    });
    expect(result.unicode).toEqual({
      nonAsciiCount: 3,
      isNfc: true,
      nfcDiffers: false,
      nfdDiffers: false,
    });
  });
});

describe("invisible and control characters", () => {
  it("collects each category with exact index, line, column, and label", () => {
    const sample = "A\u200BB\u00A0C\n\u202Edef\u00ADghi\u0007\nX\uFE0FY";
    const result = expectSuccess(analyzeText(sample));

    expect(result.invisible).toEqual({
      total: 6,
      occurrences: [
        {
          index: 1,
          codeUnitIndex: 1,
          codePoint: "U+200B",
          char: "\u200B",
          category: "zero-width",
          label: "ZERO WIDTH SPACE",
          line: 1,
          column: 2,
        },
        {
          index: 3,
          codeUnitIndex: 3,
          codePoint: "U+00A0",
          char: "\u00A0",
          category: "space",
          label: "NO-BREAK SPACE",
          line: 1,
          column: 4,
        },
        {
          index: 6,
          codeUnitIndex: 6,
          codePoint: "U+202E",
          char: "\u202E",
          category: "bidi",
          label: "RIGHT-TO-LEFT OVERRIDE",
          line: 2,
          column: 1,
        },
        {
          index: 10,
          codeUnitIndex: 10,
          codePoint: "U+00AD",
          char: "\u00AD",
          category: "soft-hyphen",
          label: "SOFT HYPHEN",
          line: 2,
          column: 5,
        },
        {
          index: 14,
          codeUnitIndex: 14,
          codePoint: "U+0007",
          char: "\u0007",
          category: "control",
          label: "BELL",
          line: 2,
          column: 9,
        },
        {
          index: 17,
          codeUnitIndex: 17,
          codePoint: "U+FE0F",
          char: "\uFE0F",
          category: "variation-selector",
          label: "VARIATION SELECTOR-16",
          line: 3,
          column: 2,
        },
      ],
      byCategory: {
        "zero-width": 1,
        space: 1,
        bidi: 1,
        "soft-hyphen": 1,
        control: 1,
        "variation-selector": 1,
      },
      truncated: false,
    });
    expect(result.whitespace.newlines).toBe(2);
    expect(result.whitespace.otherWhitespace).toBe(1);
  });

  it("tracks UTF-16 code-unit indexes separately from code-point indexes", () => {
    const result = expectSuccess(analyzeText("A\u{1F600}\u200B"));
    expect(result.invisible.occurrences).toEqual([
      {
        index: 2,
        codeUnitIndex: 3,
        codePoint: "U+200B",
        char: "\u200B",
        category: "zero-width",
        label: "ZERO WIDTH SPACE",
        line: 1,
        column: 3,
      },
    ]);
  });

  it("classifies supplementary variation selectors and C1 controls", () => {
    const result = expectSuccess(analyzeText("\u0085\u{E0100}"));
    expect(result.invisible.occurrences).toEqual([
      {
        index: 0,
        codeUnitIndex: 0,
        codePoint: "U+0085",
        char: "\u0085",
        category: "control",
        label: "NEXT LINE",
        line: 1,
        column: 1,
      },
      {
        index: 1,
        codeUnitIndex: 1,
        codePoint: "U+E0100",
        char: "\u{E0100}",
        category: "variation-selector",
        label: "VARIATION SELECTOR-17",
        line: 1,
        column: 2,
      },
    ]);
    expect(result.invisible.byCategory).toEqual({
      control: 1,
      "variation-selector": 1,
    });
    expect(result.whitespace.otherWhitespace).toBe(1);
  });

  it("truncates the occurrence list using maxInvisibleList while keeping exact totals", () => {
    const sample = "a\u200B\u200B\u200B\u200B\u200B";
    const result = expectSuccess(analyzeText(sample, { maxInvisibleList: 2 }));

    expect(result.invisible.total).toBe(5);
    expect(result.invisible.truncated).toBe(true);
    expect(result.invisible.byCategory).toEqual({ "zero-width": 5 });
    expect(result.invisible.occurrences).toHaveLength(2);
    expect(result.invisible.occurrences.map((item) => item.index)).toEqual([1, 2]);
    expect(result.invisible.occurrences.map((item) => item.column)).toEqual([2, 3]);
  });

  it("uses the default list cap of 100 and allows an explicit zero cap", () => {
    const result = expectSuccess(
      analyzeText("a" + "\u200B".repeat(120)),
    );
    expect(result.invisible.total).toBe(120);
    expect(result.invisible.truncated).toBe(true);
    expect(result.invisible.byCategory).toEqual({ "zero-width": 120 });
    expect(result.invisible.occurrences).toHaveLength(100);
    expect(result.invisible.occurrences[99]?.index).toBe(100);
    expect(result.invisible.occurrences[99]?.line).toBe(1);
    expect(result.invisible.occurrences[99]?.column).toBe(101);

    const zeroCap = expectSuccess(
      analyzeText("a\u200B", { maxInvisibleList: 0 }),
    );
    expect(zeroCap.invisible.total).toBe(1);
    expect(zeroCap.invisible.occurrences).toEqual([]);
    expect(zeroCap.invisible.truncated).toBe(true);
  });

  it("does not mark the list truncated when every finding fits", () => {
    const result = expectSuccess(
      analyzeText("a\u200B\u200B", { maxInvisibleList: 2 }),
    );
    expect(result.invisible.truncated).toBe(false);
    expect(result.invisible.occurrences).toHaveLength(2);
  });
});

describe("reading and speaking time math", () => {
  it("divides the word count by the fixed words-per-minute rates", () => {
    const text = "word ".repeat(25) + "word";
    const result = expectSuccess(analyzeText(text));
    expect(result.counts.words).toBe(26);
    expect(result.timing.readingMinutes).toBe(26 / 200);
    expect(result.timing.speakingMinutes).toBe(26 / 130);
    expect(result.timing.readingMinutes).toBe(0.13);
    expect(result.timing.speakingMinutes).toBe(0.2);
  });
});
