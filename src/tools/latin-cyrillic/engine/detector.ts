export interface ScriptStats {
  latin: number;
  cyrillic: number;
  other: number;
  total: number;
}

export interface MixedWord {
  word: string;
  index: number;
  latin: number;
  cyrillic: number;
}

export interface Anomaly {
  level: "warning" | "none";
  title: string;
  description: string;
}

export interface AnalysisResult {
  stats: ScriptStats;
  percentages: { latin: number; cyrillic: number; other: number };
  words: number;
  mixedWords: MixedWord[];
  anomaly: Anomaly;
}

function classify(codePoint: number): "latin" | "cyrillic" | null {
  if (
    (codePoint >= 0x41 && codePoint <= 0x5a) ||
    (codePoint >= 0x61 && codePoint <= 0x7a) ||
    (codePoint >= 0xc0 && codePoint <= 0x24f) ||
    (codePoint >= 0x1e00 && codePoint <= 0x1eff)
  ) {
    return "latin";
  }
  if (
    (codePoint >= 0x400 && codePoint <= 0x4ff) ||
    (codePoint >= 0x500 && codePoint <= 0x52f) ||
    (codePoint >= 0x2de0 && codePoint <= 0x2dff) ||
    (codePoint >= 0xa640 && codePoint <= 0xa69f)
  ) {
    return "cyrillic";
  }
  return null;
}

export type ScriptKind = "latin" | "cyrillic" | "other";

/** Script of a single character — used by the UI's script coloring. */
export function classifyChar(ch: string): ScriptKind {
  if (!ch) return "other";
  return classify(ch.codePointAt(0) ?? 0) ?? "other";
}

const WORD_RE = /[\p{L}\p{M}][\p{L}\p{M}'\u2019-]*/gu;

export function analyzeText(text: string): AnalysisResult {
  let latin = 0;
  let cyrillic = 0;
  let other = 0;

  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (/\s/u.test(ch)) continue;
    const kind = classify(code);
    if (kind === "latin") latin += 1;
    else if (kind === "cyrillic") cyrillic += 1;
    else other += 1;
  }
  const total = latin + cyrillic + other;

  const mixedWords: MixedWord[] = [];
  let words = 0;
  const trimmed = text.trim();
  if (trimmed.length > 0) {
    let match: RegExpExecArray | null;
    WORD_RE.lastIndex = 0;
    while ((match = WORD_RE.exec(text)) !== null) {
      words += 1;
      let wordLatin = 0;
      let wordCyr = 0;
      for (const ch of match[0]) {
        const kind = classify(ch.codePointAt(0) ?? 0);
        if (kind === "latin") wordLatin += 1;
        else if (kind === "cyrillic") wordCyr += 1;
      }
      if (wordLatin > 0 && wordCyr > 0 && mixedWords.length < 200) {
        mixedWords.push({
          word: match[0],
          index: match.index,
          latin: wordLatin,
          cyrillic: wordCyr,
        });
      }
    }
  }

  const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 100));
  const hasMixed = mixedWords.length > 0;
  const anomaly: Anomaly = hasMixed
    ? {
        level: "warning",
        title: "Mixed-script words detected",
        description:
          "Latin characters are embedded inside Cyrillic words (or vice versa). " +
          "This typically comes from copy-paste errors or keyboard-layout switches, " +
          "but it is also the signature of homograph spoofing. Mixed-script text " +
          "breaks search indexing, spell-checking and exact-match filters.",
      }
    : {
        level: "none",
        title: "No mixed-script anomalies",
        description: "Every word uses a single consistent alphabet.",
      };

  return {
    stats: { latin, cyrillic, other, total },
    percentages: {
      latin: pct(latin),
      cyrillic: pct(cyrillic),
      other: pct(other),
    },
    words,
    mixedWords,
    anomaly,
  };
}
