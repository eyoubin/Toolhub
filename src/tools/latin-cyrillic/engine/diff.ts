export interface DiffSegment {
  text: string;
  changed: boolean;
}

const MAX_DIFF_CHARS = 30_000;

/**
 * Character-aware diff, cheap for near-identical texts (the transliteration
 * case): equal lines pass through; changed lines are trimmed to their common
 * prefix/suffix so only the truly altered middle is highlighted.
 * Very large inputs degrade to whole-text marking to stay O(n).
 */
export function diffTexts(before: string, after: string): DiffSegment[] {
  if (before === after) return [{ text: after, changed: false }];
  if (before.length > MAX_DIFF_CHARS || after.length > MAX_DIFF_CHARS) {
    return [{ text: after, changed: true }];
  }

  const beforeLines = before.split("\n");
  const afterLines = after.split("\n");
  const segments: DiffSegment[] = [];

  if (beforeLines.length === afterLines.length) {
    for (let i = 0; i < afterLines.length; i++) {
      const a = beforeLines[i] as string;
      const b = afterLines[i] as string;
      if (a === b) {
        segments.push({ text: b, changed: false });
      } else {
        segments.push(...diffLine(a, b));
      }
      if (i < afterLines.length - 1) segments.push({ text: "\n", changed: false });
    }
    return segments;
  }

  // Different line counts: trim common prefix/suffix, mark the middle.
  let start = 0;
  while (
    start < beforeLines.length &&
    start < afterLines.length &&
    beforeLines[start] === afterLines[start]
  ) {
    start += 1;
  }
  let endB = beforeLines.length;
  let endA = afterLines.length;
  while (
    endB > start &&
    endA > start &&
    beforeLines[endB - 1] === afterLines[endA - 1]
  ) {
    endB -= 1;
    endA -= 1;
  }

  for (let i = 0; i < start; i++) {
    segments.push({ text: afterLines[i] as string, changed: false });
    segments.push({ text: "\n", changed: false });
  }
  for (let i = start; i < endA; i++) {
    const a = i < endB ? (beforeLines[i] as string) : "";
    segments.push(...diffLine(a, afterLines[i] as string));
    if (i < endA - 1) segments.push({ text: "\n", changed: false });
  }
  for (let i = endA; i < afterLines.length; i++) {
    segments.push({ text: "\n", changed: false });
    segments.push({ text: afterLines[i] as string, changed: true });
  }
  return mergeRuns(segments);
}

function diffLine(a: string, b: string): DiffSegment[] {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    start += 1;
  }
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA -= 1;
    endB -= 1;
  }
  const parts: DiffSegment[] = [];
  if (start > 0) parts.push({ text: b.slice(0, start), changed: false });
  if (endB > start) parts.push({ text: b.slice(start, endB), changed: true });
  if (b.length > endB) parts.push({ text: b.slice(endB), changed: false });
  return parts;
}

function mergeRuns(segments: DiffSegment[]): DiffSegment[] {
  const merged: DiffSegment[] = [];
  for (const segment of segments) {
    const last = merged[merged.length - 1];
    if (last && last.changed === segment.changed) {
      last.text += segment.text;
    } else {
      merged.push({ ...segment });
    }
  }
  return merged;
}
