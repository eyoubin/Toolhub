import type { ConfusableEntry, ScriptName } from "./types";

export interface ScriptRange {
  from: number;
  to: number;
  script: ScriptName;
}

export const SCRIPT_RANGES: readonly ScriptRange[] = [
  { from: 0x0041, to: 0x005a, script: "Latin" },
  { from: 0x0061, to: 0x007a, script: "Latin" },
  { from: 0x00c0, to: 0x024f, script: "Latin" },
  { from: 0x1e00, to: 0x1eff, script: "Latin" },
  { from: 0x0400, to: 0x052f, script: "Cyrillic" },
  { from: 0x2de0, to: 0x2dff, script: "Cyrillic" },
  { from: 0xa640, to: 0xa69f, script: "Cyrillic" },
  { from: 0x0370, to: 0x03ff, script: "Greek" },
  { from: 0x1f00, to: 0x1fff, script: "Greek" },
  { from: 0x0530, to: 0x058f, script: "Armenian" },
  { from: 0x0590, to: 0x05ff, script: "Hebrew" },
  { from: 0x0600, to: 0x06ff, script: "Arabic" },
  { from: 0x0750, to: 0x077f, script: "Arabic" },
  { from: 0x08a0, to: 0x08ff, script: "Arabic" },
  { from: 0xfb50, to: 0xfdff, script: "Arabic" },
  { from: 0xfe70, to: 0xfeff, script: "Arabic" },
  { from: 0x4e00, to: 0x9fff, script: "CJK" },
  { from: 0x3400, to: 0x4dbf, script: "CJK" },
  { from: 0x3040, to: 0x309f, script: "Hiragana" },
  { from: 0x30a0, to: 0x30ff, script: "Katakana" },
  { from: 0xac00, to: 0xd7af, script: "Hangul" },
  { from: 0x1100, to: 0x11ff, script: "Hangul" },
  { from: 0x0900, to: 0x097f, script: "Devanagari" },
  { from: 0x0e00, to: 0x0e7f, script: "Thai" },
];

export function scriptOfCodePoint(cp: number): ScriptName {
  if (!Number.isFinite(cp)) return "Common";
  const value = Math.floor(cp);
  for (const range of SCRIPT_RANGES) {
    if (value >= range.from && value <= range.to) return range.script;
  }
  return "Common";
}

export function scriptOfChar(ch: string): ScriptName {
  const cp = ch.codePointAt(0);
  return cp === undefined ? "Common" : scriptOfCodePoint(cp);
}

type ConfusableSeed = readonly [
  codePoint: number,
  name: string,
  script: ScriptName,
  looksLike: string,
];

const CONFUSABLE_SEEDS: readonly ConfusableSeed[] = [
  // Cyrillic lowercase lookalikes.
  [0x0430, "CYRILLIC SMALL LETTER A", "Cyrillic", "a"],
  [0x0435, "CYRILLIC SMALL LETTER IE", "Cyrillic", "e"],
  [0x043e, "CYRILLIC SMALL LETTER O", "Cyrillic", "o"],
  [0x0440, "CYRILLIC SMALL LETTER ER", "Cyrillic", "p"],
  [0x0441, "CYRILLIC SMALL LETTER ES", "Cyrillic", "c"],
  [0x0443, "CYRILLIC SMALL LETTER U", "Cyrillic", "y"],
  [0x0445, "CYRILLIC SMALL LETTER HA", "Cyrillic", "x"],
  [0x0456, "CYRILLIC SMALL LETTER BYELORUSSIAN-UKRAINIAN I", "Cyrillic", "i"],
  [0x0458, "CYRILLIC SMALL LETTER JE", "Cyrillic", "j"],
  [0x0455, "CYRILLIC SMALL LETTER DZE", "Cyrillic", "s"],
  [0x0501, "CYRILLIC SMALL LETTER KOMI DE", "Cyrillic", "d"],
  [0x051b, "CYRILLIC SMALL LETTER QA", "Cyrillic", "q"],
  [0x051d, "CYRILLIC SMALL LETTER WE", "Cyrillic", "w"],
  [0x044c, "CYRILLIC SMALL LETTER SOFT SIGN", "Cyrillic", "b"],
  [0x043d, "CYRILLIC SMALL LETTER EN", "Cyrillic", "h"],
  [0x043c, "CYRILLIC SMALL LETTER EM", "Cyrillic", "m"],
  [0x043a, "CYRILLIC SMALL LETTER KA", "Cyrillic", "k"],
  // Cyrillic uppercase lookalikes.
  [0x0410, "CYRILLIC CAPITAL LETTER A", "Cyrillic", "A"],
  [0x0412, "CYRILLIC CAPITAL LETTER VE", "Cyrillic", "B"],
  [0x0415, "CYRILLIC CAPITAL LETTER IE", "Cyrillic", "E"],
  [0x041a, "CYRILLIC CAPITAL LETTER KA", "Cyrillic", "K"],
  [0x041c, "CYRILLIC CAPITAL LETTER EM", "Cyrillic", "M"],
  [0x041d, "CYRILLIC CAPITAL LETTER EN", "Cyrillic", "H"],
  [0x041e, "CYRILLIC CAPITAL LETTER O", "Cyrillic", "O"],
  [0x0420, "CYRILLIC CAPITAL LETTER ER", "Cyrillic", "P"],
  [0x0421, "CYRILLIC CAPITAL LETTER ES", "Cyrillic", "C"],
  [0x0422, "CYRILLIC CAPITAL LETTER TE", "Cyrillic", "T"],
  [0x0423, "CYRILLIC CAPITAL LETTER U", "Cyrillic", "Y"],
  [0x0425, "CYRILLIC CAPITAL LETTER HA", "Cyrillic", "X"],
  [0x0406, "CYRILLIC CAPITAL LETTER BYELORUSSIAN-UKRAINIAN I", "Cyrillic", "I"],
  [0x0408, "CYRILLIC CAPITAL LETTER JE", "Cyrillic", "J"],
  [0x0405, "CYRILLIC CAPITAL LETTER DZE", "Cyrillic", "S"],
  [0x0500, "CYRILLIC CAPITAL LETTER KOMI DE", "Cyrillic", "D"],
  [0x051a, "CYRILLIC CAPITAL LETTER QA", "Cyrillic", "Q"],
  [0x051c, "CYRILLIC CAPITAL LETTER WE", "Cyrillic", "W"],
  [0x042c, "CYRILLIC CAPITAL LETTER SOFT SIGN", "Cyrillic", "B"],
  // Greek lowercase lookalikes.
  [0x03b1, "GREEK SMALL LETTER ALPHA", "Greek", "a"],
  [0x03bf, "GREEK SMALL LETTER OMICRON", "Greek", "o"],
  [0x03c1, "GREEK SMALL LETTER RHO", "Greek", "p"],
  [0x03bd, "GREEK SMALL LETTER NU", "Greek", "v"],
  [0x03b9, "GREEK SMALL LETTER IOTA", "Greek", "i"],
  [0x03ba, "GREEK SMALL LETTER KAPPA", "Greek", "k"],
  [0x03c5, "GREEK SMALL LETTER UPSILON", "Greek", "u"],
  [0x03c7, "GREEK SMALL LETTER CHI", "Greek", "x"],
  [0x03b5, "GREEK SMALL LETTER EPSILON", "Greek", "e"],
  [0x03c4, "GREEK SMALL LETTER TAU", "Greek", "t"],
  // Greek uppercase lookalikes.
  [0x0391, "GREEK CAPITAL LETTER ALPHA", "Greek", "A"],
  [0x0392, "GREEK CAPITAL LETTER BETA", "Greek", "B"],
  [0x0395, "GREEK CAPITAL LETTER EPSILON", "Greek", "E"],
  [0x0396, "GREEK CAPITAL LETTER ZETA", "Greek", "Z"],
  [0x0397, "GREEK CAPITAL LETTER ETA", "Greek", "H"],
  [0x0399, "GREEK CAPITAL LETTER IOTA", "Greek", "I"],
  [0x039a, "GREEK CAPITAL LETTER KAPPA", "Greek", "K"],
  [0x039c, "GREEK CAPITAL LETTER MU", "Greek", "M"],
  [0x039d, "GREEK CAPITAL LETTER NU", "Greek", "N"],
  [0x039f, "GREEK CAPITAL LETTER OMICRON", "Greek", "O"],
  [0x03a1, "GREEK CAPITAL LETTER RHO", "Greek", "P"],
  [0x03a4, "GREEK CAPITAL LETTER TAU", "Greek", "T"],
  [0x03a5, "GREEK CAPITAL LETTER UPSILON", "Greek", "Y"],
  [0x03a7, "GREEK CAPITAL LETTER CHI", "Greek", "X"],
  // Armenian lookalikes.
  [0x0585, "ARMENIAN SMALL LETTER OH", "Armenian", "o"],
  [0x057d, "ARMENIAN SMALL LETTER SEH", "Armenian", "u"],
  [0x0578, "ARMENIAN SMALL LETTER VO", "Armenian", "n"],
  [0x0555, "ARMENIAN CAPITAL LETTER OH", "Armenian", "O"],
  [0x054d, "ARMENIAN CAPITAL LETTER SEH", "Armenian", "U"],
  [0x0548, "ARMENIAN CAPITAL LETTER VO", "Armenian", "N"],
];

export const CONFUSABLES: ReadonlyMap<number, ConfusableEntry> = new Map(
  CONFUSABLE_SEEDS.map(([cp, name, script, looksLike]) => [
    cp,
    { name, script, looksLike },
  ]),
);

export function confusableFor(cp: number): ConfusableEntry | undefined {
  return CONFUSABLES.get(cp);
}