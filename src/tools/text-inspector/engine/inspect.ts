import {
  MAX_INVISIBLE_LIST,
  MAX_INPUT_BYTES,
  WORDS_PER_MINUTE,
  WORDS_PER_MINUTE_SPEAKING,
  type AnalyzeOptions,
  type InvisibleCategory,
  type InvisibleOccurrence,
  type InvisibleReport,
  type TextCounts,
  type TextInspectResult,
  type UnicodeStatus,
  type WhitespaceCounts,
} from "./types";

/**
 * Counting rules used by analyzeText:
 *
 * - codePoints: Unicode code points; surrogate pairs count as one.
 * - codeUnits: UTF-16 code units (JavaScript string length).
 * - graphemes: Intl.Segmenter grapheme clusters when available, else code points.
 * - words: input.split(/\s+/) tokens that contain at least one Unicode letter
 *   or number (/\p{L}|\p{N}/u). Pure punctuation tokens are excluded.
 * - uniqueWords: unique lowercased word tokens (toLocaleLowerCase()).
 * - sentences: segments left after splitting on /[.!?]+(?=\s|$)/ whose
 *   trimmed value is non-empty; zero if none.
 * - lines: input.split(/\r\n|\r|\n/); zero when input is empty.
 * - paragraphs: runs of non-blank lines (line.trim() !== "") separated by one
 *   or more blank lines.
 * - bytesUtf8: TextEncoder UTF-8 byte length.
 * - longestWordChars / longestLineChars: measured in code points.
 * - avgWordLength: total code points across counted word tokens divided by
 *   the word count, rounded to two decimals; zero when there are no words.
 * - Timing: words / 200 reading, words / 130 speaking, returned raw.
 * - otherWhitespace: Unicode White_Space characters other than U+0020, U+0009,
 *   U+000A, and U+000D. NBSP and other special spaces count here and also
 *   appear in invisible.occurrences under the "space" category.
 * - isNfc: input === input.normalize("NFC"); nfcDiffers is true when NFC
 *   normalization changes the text; nfdDiffers is true when NFD normalization
 *   changes the text.
 * - Invisible occurrences record a zero-based code-point index and UTF-16
 *   code-unit index, plus one-based line and code-point column.
 */

const LINE_BREAK = /\r\n|\r|\n/;
const WHITESPACE_SPLIT = /\s+/;
const WORD_CHARACTER = /[\p{L}\p{N}]/u;
const SENTENCE_BREAK = /[.!?]+(?=\s|$)/;
const OTHER_WHITESPACE =
  /[\u000B\u000C\u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]/gu;
const SPACE = / /g;
const TAB = /\t/g;
const CRLF = /\r\n/g;
const CARRIAGE_RETURN = /\r/g;
const NEWLINE = /\r\n|\r|\n/g;

interface InvisibleRule {
  category: InvisibleCategory;
  label: string;
}

const NAMED_INVISIBLE = new Map<number, InvisibleRule>([
  [0x200b, { category: "zero-width", label: "ZERO WIDTH SPACE" }],
  [0x200c, { category: "zero-width", label: "ZERO WIDTH NON-JOINER" }],
  [0x200d, { category: "zero-width", label: "ZERO WIDTH JOINER" }],
  [0x2060, { category: "zero-width", label: "WORD JOINER" }],
  [0xfeff, { category: "zero-width", label: "ZERO WIDTH NO-BREAK SPACE" }],
  [0x061c, { category: "bidi", label: "ARABIC LETTER MARK" }],
  [0x200e, { category: "bidi", label: "LEFT-TO-RIGHT MARK" }],
  [0x200f, { category: "bidi", label: "RIGHT-TO-LEFT MARK" }],
  [0x202a, { category: "bidi", label: "LEFT-TO-RIGHT EMBEDDING" }],
  [0x202b, { category: "bidi", label: "RIGHT-TO-LEFT EMBEDDING" }],
  [0x202c, { category: "bidi", label: "POP DIRECTIONAL FORMATTING" }],
  [0x202d, { category: "bidi", label: "LEFT-TO-RIGHT OVERRIDE" }],
  [0x202e, { category: "bidi", label: "RIGHT-TO-LEFT OVERRIDE" }],
  [0x2066, { category: "bidi", label: "LEFT-TO-RIGHT ISOLATE" }],
  [0x2067, { category: "bidi", label: "RIGHT-TO-LEFT ISOLATE" }],
  [0x2068, { category: "bidi", label: "FIRST STRONG ISOLATE" }],
  [0x2069, { category: "bidi", label: "POP DIRECTIONAL ISOLATE" }],
  [0x00a0, { category: "space", label: "NO-BREAK SPACE" }],
  [0x2000, { category: "space", label: "EN QUAD" }],
  [0x2001, { category: "space", label: "EM QUAD" }],
  [0x2002, { category: "space", label: "EN SPACE" }],
  [0x2003, { category: "space", label: "EM SPACE" }],
  [0x2004, { category: "space", label: "THREE-PER-EM SPACE" }],
  [0x2005, { category: "space", label: "FOUR-PER-EM SPACE" }],
  [0x2006, { category: "space", label: "SIX-PER-EM SPACE" }],
  [0x2007, { category: "space", label: "FIGURE SPACE" }],
  [0x2008, { category: "space", label: "PUNCTUATION SPACE" }],
  [0x2009, { category: "space", label: "THIN SPACE" }],
  [0x200a, { category: "space", label: "HAIR SPACE" }],
  [0x202f, { category: "space", label: "NARROW NO-BREAK SPACE" }],
  [0x205f, { category: "space", label: "MEDIUM MATHEMATICAL SPACE" }],
  [0x3000, { category: "space", label: "IDEOGRAPHIC SPACE" }],
  [0x00ad, { category: "soft-hyphen", label: "SOFT HYPHEN" }],
]);

const CONTROL_LABELS = new Map<number, string>([
  [0x0000, "NULL"],
  [0x0001, "START OF HEADING"],
  [0x0002, "START OF TEXT"],
  [0x0003, "END OF TEXT"],
  [0x0004, "END OF TRANSMISSION"],
  [0x0005, "ENQUIRY"],
  [0x0006, "ACKNOWLEDGE"],
  [0x0007, "BELL"],
  [0x0008, "BACKSPACE"],
  [0x000b, "LINE TABULATION"],
  [0x000c, "FORM FEED"],
  [0x000e, "SHIFT OUT"],
  [0x000f, "SHIFT IN"],
  [0x0010, "DATA LINK ESCAPE"],
  [0x0011, "DEVICE CONTROL ONE"],
  [0x0012, "DEVICE CONTROL TWO"],
  [0x0013, "DEVICE CONTROL THREE"],
  [0x0014, "DEVICE CONTROL FOUR"],
  [0x0015, "NEGATIVE ACKNOWLEDGE"],
  [0x0016, "SYNCHRONOUS IDLE"],
  [0x0017, "END OF TRANSMISSION BLOCK"],
  [0x0018, "CANCEL"],
  [0x0019, "END OF MEDIUM"],
  [0x001a, "SUBSTITUTE"],
  [0x001b, "ESCAPE"],
  [0x001c, "FILE SEPARATOR"],
  [0x001d, "GROUP SEPARATOR"],
  [0x001e, "RECORD SEPARATOR"],
  [0x001f, "UNIT SEPARATOR"],
  [0x007f, "DELETE"],
  [0x0085, "NEXT LINE"],
]);

export function classifyInvisible(codePoint: number): InvisibleRule | null {
  const named = NAMED_INVISIBLE.get(codePoint);
  if (named) return named;
  if (codePoint >= 0xfe00 && codePoint <= 0xfe0f) {
    return {
      category: "variation-selector",
      label: `VARIATION SELECTOR-${codePoint - 0xfe00 + 1}`,
    };
  }
  if (codePoint >= 0xe0100 && codePoint <= 0xe01ef) {
    return {
      category: "variation-selector",
      label: `VARIATION SELECTOR-${codePoint - 0xe0100 + 17}`,
    };
  }
  if (
    codePoint < 0x20 &&
    codePoint !== 0x09 &&
    codePoint !== 0x0a &&
    codePoint !== 0x0d
  ) {
    return {
      category: "control",
      label: CONTROL_LABELS.get(codePoint) ?? "C0 CONTROL",
    };
  }
  if (codePoint === 0x7f) {
    return { category: "control", label: "DELETE" };
  }
  if (codePoint >= 0x80 && codePoint <= 0x9f) {
    return {
      category: "control",
      label: CONTROL_LABELS.get(codePoint) ?? "C1 CONTROL",
    };
  }
  return null;
}

function countMatches(input: string, pattern: RegExp): number {
  const flags = pattern.flags.includes("g")
    ? pattern.flags
    : `${pattern.flags}g`;
  const matcher = new RegExp(pattern.source, flags);
  let count = 0;
  let match = matcher.exec(input);
  while (match !== null) {
    count += 1;
    match = matcher.exec(input);
  }
  return count;
}

function countCodePoints(input: string): number {
  let count = 0;
  let index = 0;
  while (index < input.length) {
    const codePoint = input.codePointAt(index) ?? 0;
    index += codePoint > 0xffff ? 2 : 1;
    count += 1;
  }
  return count;
}

function countGraphemes(input: string, fallback: number): number {
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    const iterator = segmenter.segment(input)[Symbol.iterator]();
    let count = 0;
    while (!iterator.next().done) count += 1;
    return count;
  }
  return fallback;
}

function formatCodePoint(codePoint: number): string {
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}`;
}

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function splitLines(input: string): string[] {
  if (input.length === 0) return [];
  return input.split(LINE_BREAK);
}

function countParagraphs(lines: readonly string[]): number {
  let paragraphs = 0;
  let inParagraph = false;
  for (const line of lines) {
    if (line.trim() === "") {
      inParagraph = false;
      continue;
    }
    if (!inParagraph) {
      paragraphs += 1;
      inParagraph = true;
    }
  }
  return paragraphs;
}

function countSentences(input: string): number {
  let sentences = 0;
  for (const part of input.split(SENTENCE_BREAK)) {
    if (part.trim() !== "") sentences += 1;
  }
  return sentences;
}

function inspectUnicode(input: string, nonAsciiCount: number): UnicodeStatus {
  if (nonAsciiCount === 0) {
    return {
      nonAsciiCount,
      isNfc: true,
      nfcDiffers: false,
      nfdDiffers: false,
    };
  }
  const isNfc = input === input.normalize("NFC");
  return {
    nonAsciiCount,
    isNfc,
    nfcDiffers: !isNfc,
    nfdDiffers: input !== input.normalize("NFD"),
  };
}

function inspectInvisible(
  input: string,
  maxInvisibleList: number,
): { report: InvisibleReport; nonAsciiCount: number } {
  const occurrences: InvisibleOccurrence[] = [];
  const byCategory: Record<string, number> = {};
  let total = 0;
  let nonAsciiCount = 0;
  let line = 1;
  let column = 1;
  let codePointIndex = 0;
  let codeUnitIndex = 0;

  while (codeUnitIndex < input.length) {
    const codePoint = input.codePointAt(codeUnitIndex) ?? 0;
    if (codePoint > 0x7f) nonAsciiCount += 1;

    const rule = classifyInvisible(codePoint);
    if (rule) {
      total += 1;
      byCategory[rule.category] = (byCategory[rule.category] ?? 0) + 1;
      if (occurrences.length < maxInvisibleList) {
        occurrences.push({
          index: codePointIndex,
          codeUnitIndex,
          codePoint: formatCodePoint(codePoint),
          char: String.fromCodePoint(codePoint),
          category: rule.category,
          label: rule.label,
          line,
          column,
        });
      }
    }

    if (codePoint === 0x0d && input.charCodeAt(codeUnitIndex + 1) === 0x0a) {
      codeUnitIndex += 2;
      codePointIndex += 2;
      line += 1;
      column = 1;
      continue;
    }

    if (codePoint === 0x0d || codePoint === 0x0a) {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }

    codeUnitIndex += codePoint > 0xffff ? 2 : 1;
    codePointIndex += 1;
  }

  return {
    report: {
      total,
      occurrences,
      byCategory,
      truncated: total > occurrences.length,
    },
    nonAsciiCount,
  };
}

export function analyzeText(
  input: string,
  options: AnalyzeOptions = {},
): TextInspectResult {
  const maxBytes = options.maxBytes ?? MAX_INPUT_BYTES;
  const maxInvisibleList = Math.max(
    0,
    Math.floor(options.maxInvisibleList ?? MAX_INVISIBLE_LIST),
  );

  const bytesUtf8 = new TextEncoder().encode(input).length;
  if (bytesUtf8 > maxBytes) {
    return { state: "too-large", byteLength: bytesUtf8, maxBytes };
  }
  if (input.trim() === "") {
    return { state: "empty-input" };
  }

  const lines = splitLines(input);
  const words = input
    .split(WHITESPACE_SPLIT)
    .filter((token) => WORD_CHARACTER.test(token));

  let totalWordChars = 0;
  let longestWordChars = 0;
  const unique = new Set<string>();
  for (const word of words) {
    const length = countCodePoints(word);
    totalWordChars += length;
    if (length > longestWordChars) longestWordChars = length;
    unique.add(word.toLocaleLowerCase());
  }

  let longestLineChars = 0;
  for (const line of lines) {
    const length = countCodePoints(line);
    if (length > longestLineChars) longestLineChars = length;
  }

  const codePoints = countCodePoints(input);
  const counts: TextCounts = {
    codePoints,
    codeUnits: input.length,
    graphemes: countGraphemes(input, codePoints),
    words: words.length,
    uniqueWords: unique.size,
    sentences: countSentences(input),
    lines: lines.length,
    paragraphs: countParagraphs(lines),
    bytesUtf8,
    longestWordChars,
    longestLineChars,
    avgWordLength:
      words.length === 0 ? 0 : roundToTwo(totalWordChars / words.length),
  };

  const whitespace: WhitespaceCounts = {
    spaces: countMatches(input, SPACE),
    tabs: countMatches(input, TAB),
    newlines: countMatches(input, NEWLINE),
    crlf: countMatches(input, CRLF),
    carriageReturns: countMatches(input, CARRIAGE_RETURN),
    otherWhitespace: countMatches(input, OTHER_WHITESPACE),
  };

  const { report: invisible, nonAsciiCount } = inspectInvisible(
    input,
    maxInvisibleList,
  );

  return {
    state: "success",
    counts,
    timing: {
      readingMinutes: counts.words / WORDS_PER_MINUTE,
      speakingMinutes: counts.words / WORDS_PER_MINUTE_SPEAKING,
    },
    whitespace,
    invisible,
    unicode: inspectUnicode(input, nonAsciiCount),
  };
}
