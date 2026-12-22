/**
 * Protection for template placeholder tokens shared by every tool.
 * - [square brackets]        → always protected (app placeholders)
 * - {a,x} {n,3-7} …          → protected (random-string macros)
 * - (a,x) (Aa,12) …          → protected (fixed-string macros)
 * Ordinary prose in parentheses is NOT protected — only the exact macro shape.
 */

export interface CharRange {
  start: number;
  end: number;
}

const BRACKET_TOKEN = /\[[^[\]\n]{1,80}]/g;
const CURLY_MACRO = /\{[aAaAnNc]{1,3}\s*,\s*\d+(?:\s*-\s*\d+)?}/g;
const PAREN_MACRO = /\([aAaAnNc]{1,3}\s*,\s*\d+(?:\s*-\s*\d+)?\)/g;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function mergeRanges(ranges: CharRange[]): CharRange[] {
  if (ranges.length === 0) return [];
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: CharRange[] = [{ ...sorted[0] as CharRange }];
  for (let i = 1; i < sorted.length; i++) {
    const last = merged[merged.length - 1] as CharRange;
    const next = sorted[i] as CharRange;
    if (next.start <= last.end) {
      last.end = Math.max(last.end, next.end);
    } else {
      merged.push({ ...next });
    }
  }
  return merged;
}

export function findProtectedRanges(
  text: string,
  extraLiterals: readonly string[] = [],
): CharRange[] {
  const ranges: CharRange[] = [];
  for (const source of [BRACKET_TOKEN, CURLY_MACRO, PAREN_MACRO]) {
    const re = new RegExp(source.source, "g");
    let match: RegExpExecArray | null;
    while ((match = re.exec(text)) !== null) {
      ranges.push({ start: match.index, end: match.index + match[0].length });
    }
  }
  for (const term of extraLiterals) {
    const literal = term.trim();
    if (!literal) continue;
    const re = new RegExp(escapeRegExp(literal), "gi");
    let match: RegExpExecArray | null;
    while ((match = re.exec(text)) !== null) {
      ranges.push({ start: match.index, end: match.index + match[0].length });
    }
  }
  return mergeRanges(ranges);
}

/** Ascending-index membership test (call sites visit characters in order). */
export function createRangePredicate(
  ranges: readonly CharRange[],
): (index: number) => boolean {
  let pointer = 0;
  return (index: number) => {
    while (pointer < ranges.length && (ranges[pointer] as CharRange).end <= index) {
      pointer += 1;
    }
    const range = ranges[pointer] as CharRange | undefined;
    return !!range && index >= range.start && index < range.end;
  };
}

/** Whether [start, end) overlaps any protected range. */
export function intersectsProtected(
  ranges: readonly CharRange[],
  start: number,
  end: number,
): boolean {
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const range = ranges[mid] as CharRange;
    if (range.end <= start) low = mid + 1;
    else if (range.start >= end) high = mid - 1;
    else return true;
  }
  return false;
}
