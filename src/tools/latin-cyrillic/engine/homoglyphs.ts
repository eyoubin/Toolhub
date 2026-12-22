import type { Direction } from "./types";
import {
  createRangePredicate,
  findProtectedRanges,
} from "@/lib/protected-tokens";

export type HomoglyphScope = "strict" | "extended";

export interface HomoglyphPair {
  latin: string;
  cyrillic: string;
  scope: HomoglyphScope;
  note?: string;
}

/**
 * Strict: exact visual identicals in standard upright sans/serif fonts.
 * Extended: adds regional/historical lookalikes (Ukrainian/Belarusian і,
 * Serbian/Macedonian ј, Macedonian ѕ).
 */
export const HOMOGLYPHS: readonly HomoglyphPair[] = [
  { latin: "A", cyrillic: "А", scope: "strict" },
  { latin: "B", cyrillic: "В", scope: "strict" },
  { latin: "C", cyrillic: "С", scope: "strict" },
  { latin: "E", cyrillic: "Е", scope: "strict" },
  { latin: "H", cyrillic: "Н", scope: "strict" },
  { latin: "K", cyrillic: "К", scope: "strict" },
  { latin: "M", cyrillic: "М", scope: "strict" },
  { latin: "O", cyrillic: "О", scope: "strict" },
  { latin: "P", cyrillic: "Р", scope: "strict" },
  { latin: "T", cyrillic: "Т", scope: "strict" },
  { latin: "X", cyrillic: "Х", scope: "strict" },
  { latin: "a", cyrillic: "а", scope: "strict" },
  { latin: "c", cyrillic: "с", scope: "strict" },
  { latin: "e", cyrillic: "е", scope: "strict" },
  { latin: "o", cyrillic: "о", scope: "strict" },
  { latin: "p", cyrillic: "р", scope: "strict" },
  { latin: "x", cyrillic: "х", scope: "strict" },
  { latin: "y", cyrillic: "у", scope: "strict" },
  {
    latin: "i",
    cyrillic: "і",
    scope: "extended",
    note: "Ukrainian/Belarusian Cyrillic і",
  },
  {
    latin: "j",
    cyrillic: "ј",
    scope: "extended",
    note: "Serbian/Macedonian Cyrillic ј",
  },
  {
    latin: "s",
    cyrillic: "ѕ",
    scope: "extended",
    note: "Macedonian Cyrillic ѕ",
  },
];

const latinToCyr: Record<HomoglyphScope, Map<string, string>> = {
  strict: new Map(),
  extended: new Map(),
};
const cyrToLatin: Record<HomoglyphScope, Map<string, string>> = {
  strict: new Map(),
  extended: new Map(),
};

for (const pair of HOMOGLYPHS) {
  // Extended scope is a superset: it always registers every pair.
  latinToCyr.extended.set(pair.latin, pair.cyrillic);
  cyrToLatin.extended.set(pair.cyrillic, pair.latin);
  if (pair.scope === "strict") {
    latinToCyr.strict.set(pair.latin, pair.cyrillic);
    cyrToLatin.strict.set(pair.cyrillic, pair.latin);
  }
}

export interface SwapTwinsResult {
  output: string;
  swapped: number;
}

/** Swap only shared letterforms; script-unique letters pass untouched.
 *  App placeholder tokens like [username] or {a,12} are never swapped. */
export function swapTwins(
  text: string,
  direction: Direction,
  scope: HomoglyphScope,
): SwapTwinsResult {
  const map = direction === "latin-to-cyrillic" ? latinToCyr : cyrToLatin;
  const table = map[scope];
  const isProtected = createRangePredicate(findProtectedRanges(text));
  const out: string[] = [];
  let swapped = 0;
  let charIndex = 0;
  for (const ch of text) {
    const twin = isProtected(charIndex) ? undefined : table.get(ch);
    if (twin !== undefined) {
      out.push(twin);
      swapped += 1;
    } else {
      out.push(ch);
    }
    charIndex += ch.length;
  }
  return { output: out.join(""), swapped };
}

export interface TwinInfo {
  ch: string;
  twin: string;
  direction: Direction;
}

/** Which twin (if any) this character has, honoring scope. */
export function twinOf(ch: string, scope: HomoglyphScope): TwinInfo | null {
  const cyr = latinToCyr[scope].get(ch);
  if (cyr !== undefined) return { ch, twin: cyr, direction: "latin-to-cyrillic" };
  const lat = cyrToLatin[scope].get(ch);
  if (lat !== undefined) return { ch, twin: lat, direction: "cyrillic-to-latin" };
  return null;
}
