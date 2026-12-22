export interface ExclusionOptions {
  urls: boolean;
  emails: boolean;
  numbers: boolean;
  codeBlocks: boolean;
  emoji: boolean;
}

export const DEFAULT_EXCLUSIONS: ExclusionOptions = {
  urls: true,
  emails: true,
  numbers: true,
  codeBlocks: true,
  emoji: true,
};

interface PatternDef {
  pattern: RegExp;
  enabled: (options: ExclusionOptions) => boolean;
}

const PATTERNS: PatternDef[] = [
  {
    pattern: /(?:https?:\/\/|www\.)[^\s<>"'）)\]}]+|(?:[\w-]+\.)+(?:com|net|org|io|dev|info|edu|gov|ru|ua|bg|rs|mk|by|kz|uz)\b(?:\/[^\s]*)?/gi,
    enabled: (o) => o.urls,
  },
  {
    pattern: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi,
    enabled: (o) => o.emails,
  },
  {
    pattern: /```[\s\S]*?```|`[^`\n]+`/g,
    enabled: (o) => o.codeBlocks,
  },
  {
    pattern: /\d+(?:[.,:]\d+)*/g,
    enabled: (o) => o.numbers,
  },
  {
    pattern: /\p{Extended_Pictographic}/gu,
    enabled: (o) => o.emoji,
  },
];

export interface ProtectedSpan {
  start: number;
  end: number;
}

/** Compute the merged set of ranges that must pass through untouched. */
export function collectProtectedSpans(
  text: string,
  options: ExclusionOptions,
): ProtectedSpan[] {
  const ranges: ProtectedSpan[] = [];
  for (const { pattern, enabled } of PATTERNS) {
    if (!enabled(options)) continue;
    const re = new RegExp(pattern.source, pattern.flags);
    let match: RegExpExecArray | null;
    while ((match = re.exec(text)) !== null) {
      if (match[0].length === 0) {
        re.lastIndex += 1;
        continue;
      }
      ranges.push({ start: match.index, end: match.index + match[0].length });
    }
  }
  if (ranges.length === 0) return ranges;
  ranges.sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: ProtectedSpan[] = [ranges[0]];
  for (let i = 1; i < ranges.length; i++) {
    const last = merged[merged.length - 1];
    const next = ranges[i];
    if (next.start <= last.end) {
      last.end = Math.max(last.end, next.end);
    } else {
      merged.push(next);
    }
  }
  return merged;
}
