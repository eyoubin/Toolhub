export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MAX_INVISIBLE_LIST = 100;
export const WORDS_PER_MINUTE = 200;
export const WORDS_PER_MINUTE_SPEAKING = 130;

export type InvisibleCategory =
  | "zero-width"
  | "bidi"
  | "space"
  | "control"
  | "soft-hyphen"
  | "variation-selector";

export interface InvisibleOccurrence {
  /** Zero-based index of the character in Unicode code points. */
  index: number;
  /** Zero-based index of the character in UTF-16 code units. */
  codeUnitIndex: number;
  /** Code point formatted as U+XXXX (uppercase hex, at least four digits). */
  codePoint: string;
  /** The raw character, kept for programmatic consumers. */
  char: string;
  category: InvisibleCategory;
  label: string;
  /** One-based line number using the same line breaks as the lines count. */
  line: number;
  /** One-based column within the line, counted in code points. */
  column: number;
}

export interface InvisibleReport {
  /** Exact number of invisible or control characters in the input. */
  total: number;
  /** At most maxInvisibleList findings, in input order. */
  occurrences: InvisibleOccurrence[];
  /** Exact counts per category; only categories with a count above zero appear. */
  byCategory: Record<string, number>;
  /** True when occurrences were capped by maxInvisibleList. */
  truncated: boolean;
}

export interface TextCounts {
  /** Unicode code points (surrogate pairs count once). */
  codePoints: number;
  /** UTF-16 code units (JavaScript string length). */
  codeUnits: number;
  /** Grapheme clusters from Intl.Segmenter, or code points as a fallback. */
  graphemes: number;
  /** Whitespace-separated tokens containing at least one letter or number. */
  words: number;
  /** Unique words after toLocaleLowerCase(). */
  uniqueWords: number;
  /** Segments left after splitting on [.!?]+ before whitespace or end, trimmed. */
  sentences: number;
  /** Parts produced by splitting on CRLF, CR, or LF; zero for empty input. */
  lines: number;
  /** Runs of non-blank lines separated by one or more blank lines. */
  paragraphs: number;
  /** UTF-8 byte length from TextEncoder. */
  bytesUtf8: number;
  /** Longest counted word measured in code points. */
  longestWordChars: number;
  /** Longest line measured in code points. */
  longestLineChars: number;
  /** Mean length of counted word tokens in code points, rounded to 2 decimals. */
  avgWordLength: number;
}

export interface TimingEstimate {
  /** words / WORDS_PER_MINUTE, returned raw. */
  readingMinutes: number;
  /** words / WORDS_PER_MINUTE_SPEAKING, returned raw. */
  speakingMinutes: number;
}

export interface WhitespaceCounts {
  /** U+0020 SPACE. */
  spaces: number;
  /** U+0009 TAB. */
  tabs: number;
  /** Line breaks: CRLF counts once, lone CR and lone LF count once each. */
  newlines: number;
  /** U+000D U+000A pairs. */
  crlf: number;
  /** Every U+000D character, including those that are part of CRLF pairs. */
  carriageReturns: number;
  /** Unicode White_Space characters other than space, tab, LF, and CR. */
  otherWhitespace: number;
}

export interface UnicodeStatus {
  /** Number of code points above U+007F. */
  nonAsciiCount: number;
  /** True when input === input.normalize("NFC"). */
  isNfc: boolean;
  /** True when normalizing to NFC changes the input. */
  nfcDiffers: boolean;
  /** True when normalizing to NFD changes the input. */
  nfdDiffers: boolean;
}

export interface AnalyzeOptions {
  maxBytes?: number;
  maxInvisibleList?: number;
}

export type TextInspectResult =
  | {
      state: "success";
      counts: TextCounts;
      timing: TimingEstimate;
      whitespace: WhitespaceCounts;
      invisible: InvisibleReport;
      unicode: UnicodeStatus;
    }
  | { state: "empty-input" }
  | { state: "too-large"; byteLength: number; maxBytes: number };
