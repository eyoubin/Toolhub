/**
 * Dictionary registry and the one matcher both the analyzer and the cleaner
 * use, so a term that gets flagged is exactly the term that gets rewritten.
 *
 * Matching is diacritic-insensitive: the text is folded (accents stripped,
 * lowercased) while keeping a map from every folded character back to its
 * source index in the original string. A match found on the folded copy is
 * therefore reported as a range over the original text, and a French creative
 * typed without accents still hits "immédiatement".
 */

import { EN_DICTIONARY } from "./en";
import { NL_DICTIONARY } from "./nl";
import { DA_DICTIONARY } from "./da";
import { SV_DICTIONARY } from "./sv";
import { FR_DICTIONARY } from "./fr";
import { LANGUAGES, type DictionaryEntry, type LangCode } from "./types";

export type { DictionaryEntry, LangCode } from "./types";
export type { SpamCategory } from "./types";
export { LANGUAGES, SOURCE_INDUSTRY, SOURCE_SA, SOURCE_TRANSLATED } from "./types";

export const DICTIONARIES: Record<LangCode, readonly DictionaryEntry[]> = {
  en: EN_DICTIONARY,
  nl: NL_DICTIONARY,
  da: DA_DICTIONARY,
  sv: SV_DICTIONARY,
  fr: FR_DICTIONARY,
};

/**
 * Folded form of a string: accents removed, lowercased.
 *
 * One code point may fold to several, so this is only safe to use where
 * lengths need not correspond.
 */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Fold `text` while remembering, for every folded character, the index of the
 * original character it came from. Appends a sentinel equal to `text.length`
 * so a match ending at the last character has an end index that still works
 * for `slice`.
 */
export function foldWithMap(text: string): { folded: string; map: number[] } {
  let folded = "";
  const map: number[] = [];
  let index = 0;
  for (const original of text) {
    const part = fold(original);
    for (let i = 0; i < part.length; i += 1) {
      folded += part[i];
      map.push(index);
    }
    index += original.length;
  }
  map.push(text.length);
  return { folded, map };
}

export interface CompiledLanguage {
  code: LangCode;
  label: string;
  /** folded term -> entry */
  entries: Map<string, DictionaryEntry>;
  /** folded terms, longest first, so phrases win over their own words */
  terms: string[];
}

export function compileDictionary(
  code: LangCode,
  label: string,
  entries: readonly DictionaryEntry[],
): CompiledLanguage {
  const map = new Map<string, DictionaryEntry>();
  for (const entry of entries) {
    const key = fold(entry.term);
    if (!map.has(key)) map.set(key, entry);
  }
  return {
    code,
    label,
    entries: map,
    terms: [...map.keys()].sort((a, b) => b.length - a.length),
  };
}

const COMPILED: CompiledLanguage[] = LANGUAGES.map((meta) =>
  compileDictionary(meta.code, meta.label, DICTIONARIES[meta.code]),
);

export const ALL_LANGUAGES = COMPILED;

export function getLanguage(code: string): CompiledLanguage {
  const wanted = fold(code).slice(0, 2);
  return (
    COMPILED.find((language) => language.code === wanted) ??
    (COMPILED.find((language) => language.code === "en") as CompiledLanguage)
  );
}

export interface TermMatch {
  /** range over the ORIGINAL string */
  start: number;
  end: number;
  entry: DictionaryEntry;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const LETTER = "\\p{L}\\p{N}";
const MATCHER_CACHE = new WeakMap<CompiledLanguage, RegExp>();

/**
 * Whole-term matcher over folded text. Lookarounds rather than \b so terms
 * starting or ending with a non-word character ("100% free") still match.
 */
function matcherFor(language: CompiledLanguage): RegExp {
  const cached = MATCHER_CACHE.get(language);
  if (cached) return cached;
  const alternatives = language.terms.map(escapeRegExp).join("|");
  const re = new RegExp(
    `(?<![${LETTER}])(?:${alternatives})(?![${LETTER}])`,
    "gu",
  );
  MATCHER_CACHE.set(language, re);
  return re;
}

/**
 * Find every dictionary term in `text`, longest term first, without overlaps,
 * in the order they appear. Ranges are indices into `text` itself.
 */
export function findTermMatches(
  text: string,
  language: CompiledLanguage,
): TermMatch[] {
  if (!text) return [];
  const { folded, map } = foldWithMap(text);
  const re = matcherFor(language);
  re.lastIndex = 0;

  const matches: TermMatch[] = [];
  for (const match of folded.matchAll(re)) {
    const entry = language.entries.get(match[0]);
    if (!entry) continue;
    const from = match.index ?? 0;
    const start = map[from];
    const end = map[from + match[0].length] ?? text.length;
    if (end <= start) continue;
    matches.push({ start, end, entry });
  }
  return matches;
}
