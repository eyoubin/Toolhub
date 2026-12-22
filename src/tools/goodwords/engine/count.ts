export type ConstraintType = "chars" | "words" | "sentences" | "lines";

export interface TextCounts {
  chars: number;
  charsNoSpaces: number;
  words: number;
  sentences: number;
  lines: number;
}

export function countText(text: string): TextCounts {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const sentences = trimmed
    ? trimmed
        .split(/(?<=[.!?…])\s+/)
        .map((s) => s.trim())
        .filter(Boolean).length
    : 0;
  const lines = trimmed ? trimmed.split(/\n/).filter((l) => l.trim()).length : 0;
  return {
    chars: text.length,
    charsNoSpaces: text.replace(/\s/g, "").length,
    words,
    sentences,
    lines,
  };
}

export function countOf(counts: TextCounts, type: ConstraintType): number {
  switch (type) {
    case "chars":
      return counts.chars;
    case "words":
      return counts.words;
    case "sentences":
      return counts.sentences;
    case "lines":
      return counts.lines;
  }
}

export type Compliance = "exact" | "close" | "off";

/** How far off the target a generated text may be and still pass server retry. */
export function isWithinTolerance(
  actual: number,
  target: number,
  type: ConstraintType,
): boolean {
  switch (type) {
    case "chars":
      return Math.abs(actual - target) <= Math.max(2, Math.round(target * 0.02));
    case "words":
      return Math.abs(actual - target) <= 1;
    case "sentences":
    case "lines":
      return actual === target;
  }
}

/** Client-facing verdict for the live compliance panel. */
export function complianceOf(
  actual: number,
  target: number,
  type: ConstraintType,
): Compliance {
  if (actual === target) return "exact";
  switch (type) {
    case "chars":
      return Math.abs(actual - target) <= Math.max(5, Math.round(target * 0.05))
        ? "close"
        : "off";
    case "words":
      return Math.abs(actual - target) <= 2 ? "close" : "off";
    case "sentences":
    case "lines":
      return Math.abs(actual - target) <= 1 ? "close" : "off";
  }
}
