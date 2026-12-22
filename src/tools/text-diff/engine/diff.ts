/**
 * LCS-based diff for the Text Diff Checker. Pure functions — lines, words
 * or characters, with ignore-case / ignore-whitespace options.
 */

export type DiffMode = "lines" | "words" | "chars";
export type DiffOpType = "equal" | "removed" | "added";

export interface DiffRow {
  type: DiffOpType;
  left: string | null;
  right: string | null;
  /** 1-based line number in the left/right source (lines mode) */
  leftLine: number | null;
  rightLine: number | null;
}

export interface InlineSegment {
  type: DiffOpType;
  value: string;
}

export interface DiffResult {
  rows: DiffRow[];
  inline: InlineSegment[];
  added: number;
  removed: number;
  unchanged: number;
}

export interface DiffOptions {
  mode?: DiffMode;
  ignoreCase?: boolean;
  ignoreWhitespace?: boolean;
}

const MAX_TOKENS = 6000;

interface Op {
  type: "equal" | "del" | "ins";
  aIndex: number | null;
  bIndex: number | null;
}

/** Classic LCS backtrack producing ordered ops. */
function lcsOps(a: string[], b: string[]): Op[] {
  const n = a.length;
  const m = b.length;
  // Guard rail: very large inputs fall back to a simple replace.
  if (n * m > 36_000_000) {
    return [
      ...a.map((_, i) => ({ type: "del" as const, aIndex: i, bIndex: null })),
      ...b.map((_, i) => ({ type: "ins" as const, aIndex: null, bIndex: i })),
    ];
  }
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i]![j] = a[i] === b[j] ? (lcs[i + 1]![j + 1] as number) + 1 : Math.max(lcs[i + 1]![j] as number, lcs[i]![j + 1] as number);
    }
  }
  const ops: Op[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ type: "equal", aIndex: i, bIndex: j });
      i += 1;
      j += 1;
    } else if ((lcs[i + 1]![j] as number) >= (lcs[i]![j + 1] as number)) {
      ops.push({ type: "del", aIndex: i, bIndex: null });
      i += 1;
    } else {
      ops.push({ type: "ins", aIndex: null, bIndex: j });
      j += 1;
    }
  }
  while (i < n) {
    ops.push({ type: "del", aIndex: i, bIndex: null });
    i += 1;
  }
  while (j < m) {
    ops.push({ type: "ins", aIndex: null, bIndex: j });
    j += 1;
  }
  return ops;
}

function normalize(text: string, options: DiffOptions): string {
  let value = options.ignoreCase ? text.toLowerCase() : text;
  if (options.ignoreWhitespace) value = value.replace(/\s+/g, " ").trim();
  return value;
}

function splitLeft(text: string, mode: DiffMode): string[] {
  if (mode === "lines") return text.split(/\r\n|\r|\n/);
  if (mode === "words") return text.split(/(\s+)/).filter((part) => part.length > 0);
  return [...text];
}

/** Canonical forms compared by the LCS table (originals kept for display). */
function comparableTokens(tokens: string[], options: DiffOptions, mode: DiffMode): string[] {
  return tokens.map((token) => {
    // In words mode any whitespace run matches any other run ("a  b" ≡ "a b").
    if (mode === "words" && /^\s+$/.test(token)) return " ";
    return normalize(token, options);
  });
}

export function diffText(left: string, right: string, options: DiffOptions = {}): DiffResult {
  const mode = options.mode ?? "lines";
  const a = splitLeft(left, mode);
  const b = splitLeft(right, mode);
  if (a.length > MAX_TOKENS || b.length > MAX_TOKENS) {
    throw new Error(
      `Input too large for diffing (max ${MAX_TOKENS} ${mode === "lines" ? "lines" : "units"} per side)`,
    );
  }

  const canonicalA = comparableTokens(a, options, mode);
  const canonicalB = comparableTokens(b, options, mode);
  const ops = lcsOps(canonicalA, canonicalB);

  const rows: DiffRow[] = [];
  const inline: InlineSegment[] = [];
  let added = 0;
  let removed = 0;
  let unchanged = 0;
  let leftLine = 0;
  let rightLine = 0;

  for (const op of ops) {
    if (op.type === "equal") {
      const aIndex = op.aIndex as number;
      const bIndex = op.bIndex as number;
      unchanged += 1;
      if (mode === "lines") {
        leftLine += 1;
        rightLine += 1;
        rows.push({
          type: "equal",
          left: a[aIndex] as string,
          right: b[bIndex] as string,
          leftLine,
          rightLine,
        });
      } else {
        inline.push({ type: "equal", value: a[aIndex] as string });
      }
    } else if (op.type === "del") {
      const aIndex = op.aIndex as number;
      removed += 1;
      if (mode === "lines") {
        leftLine += 1;
        rows.push({ type: "removed", left: a[aIndex] as string, right: null, leftLine, rightLine: null });
      } else {
        inline.push({ type: "removed", value: a[aIndex] as string });
      }
    } else {
      const bIndex = op.bIndex as number;
      added += 1;
      if (mode === "lines") {
        rightLine += 1;
        rows.push({ type: "added", left: null, right: b[bIndex] as string, leftLine: null, rightLine });
      } else {
        inline.push({ type: "added", value: b[bIndex] as string });
      }
    }
  }

  // Group consecutive ins/del pairs already sit in order — good enough for
  // display. Collapse empty trailing lines artifacts: none needed.

  return { rows, inline, added, removed, unchanged };
}
