import type { TruncateResult } from "./types";

export const MIN_CUSTOM_WIDTH = 1;
export const MAX_CUSTOM_WIDTH = 200;
export const MAX_SUBJECT_CHARS = 500;
export const MAX_PREHEADER_CHARS = 500;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function isZeroWidth(cp: number): boolean {
  return (
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x1ab0 && cp <= 0x1aff) ||
    (cp >= 0x1dc0 && cp <= 0x1dff) ||
    (cp >= 0x20d0 && cp <= 0x20ff) ||
    (cp >= 0xfe20 && cp <= 0xfe2f) ||
    (cp >= 0x200b && cp <= 0x200f) ||
    cp === 0x2060 ||
    cp === 0x00ad ||
    cp === 0xfeff ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    (cp >= 0xe0100 && cp <= 0xe01ef) ||
    (cp >= 0x0000 && cp <= 0x001f) ||
    (cp >= 0x007f && cp <= 0x009f)
  );
}

function isWide(cp: number): boolean {
  return (
    (cp >= 0x1100 && cp <= 0x115f) ||
    (cp >= 0x2e80 && cp <= 0xa4cf) ||
    (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xfe30 && cp <= 0xfe4f) ||
    (cp >= 0xff00 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x1f300 && cp <= 0x1faff) ||
    cp >= 0x20000
  );
}

/**
 * Approximate column width of a single Unicode code point.
 * This is a heuristic character-width model, not font metrics.
 */
export function charWidth(cp: number): number {
  if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff) return 0;
  if (isZeroWidth(cp)) return 0;
  if (isWide(cp)) return 2;
  if (cp === 0x20 || cp === 0xa0) return 0.5;
  const ch = String.fromCodePoint(cp);
  if (ch === "m" || ch === "w" || ch === "M" || ch === "W" || ch === "@") return 1.4;
  if (".,:;'|!il".includes(ch)) return 0.5;
  if (cp >= 0x41 && cp <= 0x5a) return 1.15;
  return 1;
}

/** Sum approximate column widths over Unicode code points (never splits surrogate pairs). */
export function approxWidth(text: string): number {
  let total = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined) total += charWidth(cp);
  }
  return round2(total);
}

/**
 * Truncate text to an approximate column budget, appending an ellipsis when it
 * does not fit. Trailing zero-width marks stay attached to their base code point.
 */
export function truncateToWidth(
  text: string,
  maxWidth: number,
  ellipsis = "...",
): TruncateResult {
  const codePoints = Array.from(text);
  const totalCodePoints = codePoints.length;
  const fullWidth = approxWidth(text);
  if (fullWidth <= maxWidth) {
    return {
      text,
      width: fullWidth,
      truncated: false,
      keptCodePoints: totalCodePoints,
      totalCodePoints,
    };
  }

  const ellipsisWidth = approxWidth(ellipsis);
  if (ellipsisWidth > maxWidth) {
    return {
      text: ellipsis,
      width: ellipsisWidth,
      truncated: true,
      keptCodePoints: 0,
      totalCodePoints,
    };
  }

  let width = 0;
  let kept = 0;
  while (kept < codePoints.length) {
    let groupEnd = kept + 1;
    while (groupEnd < codePoints.length) {
      const nextCp = codePoints[groupEnd]?.codePointAt(0);
      if (nextCp !== undefined && charWidth(nextCp) === 0) groupEnd += 1;
      else break;
    }
    let groupWidth = 0;
    for (let i = kept; i < groupEnd; i += 1) {
      const cp = codePoints[i]?.codePointAt(0);
      if (cp !== undefined) groupWidth += charWidth(cp);
    }
    if (width + groupWidth + ellipsisWidth <= maxWidth + 1e-9) {
      width += groupWidth;
      kept = groupEnd;
    } else {
      break;
    }
  }

  const keptText = codePoints.slice(0, kept).join("").replace(/ +$/u, "");
  const preview = `${keptText}${ellipsis}`;
  return {
    text: preview,
    width: approxWidth(preview),
    truncated: true,
    keptCodePoints: Array.from(keptText).length,
    totalCodePoints,
  };
}
