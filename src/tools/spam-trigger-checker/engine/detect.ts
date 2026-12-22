/**
 * Local language detection for the spam checker.
 *
 * Normal prose is classified by the shared stopword heuristic used by the
 * HTML translator. Short promotional copy gets a second signal from terms
 * that occur in only one spam dictionary. Weak, tied and unsupported results
 * stay inconclusive instead of being forced into the wrong pack.
 */

import { detectLanguage } from "../../html-translate/engine/detect";
import {
  DICTIONARIES,
  compileDictionary,
  findTermMatches,
  fold,
  getLanguage,
  type LangCode,
} from "./dictionaries";
import { LANGUAGES } from "./dictionaries/types";

export type LanguageSelection = "auto" | LangCode;

export interface SpamLanguageDetection {
  code: LangCode;
  label: string;
  /** Relative strength of the winning evidence, not a calibrated probability. */
  confidence: number;
  evidence: "text" | "dictionary" | "combined";
}

export interface LanguageResolution {
  code: LangCode;
  detection: SpamLanguageDetection | null;
  automatic: boolean;
  fallback: boolean;
}

interface Score {
  code: LangCode;
  points: number;
  dictionaryPoints: number;
  textPoints: number;
}

const SAMPLE_LIMIT = 20_000;
const SUPPORTED_CODES = new Set<string>(LANGUAGES.map((language) => language.code));
const TERM_LANGUAGES = new Map<string, Set<LangCode>>();
const DISTINCTIVE_DICTIONARIES = new Map<
  LangCode,
  ReturnType<typeof compileDictionary>
>();

for (const language of LANGUAGES) {
  for (const entry of DICTIONARIES[language.code]) {
    const term = fold(entry.term);
    const owners = TERM_LANGUAGES.get(term) ?? new Set<LangCode>();
    owners.add(language.code);
    TERM_LANGUAGES.set(term, owners);
  }
}

for (const language of LANGUAGES) {
  const entries = DICTIONARIES[language.code].filter(
    (entry) => TERM_LANGUAGES.get(fold(entry.term))?.size === 1,
  );
  DISTINCTIVE_DICTIONARIES.set(
    language.code,
    compileDictionary(language.code, language.label, entries),
  );
}

export function isLangCode(code: string): code is LangCode {
  return SUPPORTED_CODES.has(code);
}

function termWeight(term: string): number {
  const words = term.match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.length >= 3) return 5;
  if (words.length === 2) return 4;
  if ((words[0]?.length ?? 0) >= 8) return 2;
  return 1;
}

function dictionaryScore(text: string, code: LangCode): number {
  const language = DISTINCTIVE_DICTIONARIES.get(code);
  if (!language || language.terms.length === 0) return 0;

  const occurrences = new Map<string, number>();
  let points = 0;
  for (const match of findTermMatches(text, language)) {
    const term = fold(match.entry.term);
    const count = occurrences.get(term) ?? 0;
    if (count >= 2) continue;
    occurrences.set(term, count + 1);
    points += termWeight(term);
  }
  return points;
}

/** Detect one of the five packs supported by the spam checker. */
export function detectSpamLanguage(text: string): SpamLanguageDetection | null {
  const sample = text.slice(0, SAMPLE_LIMIT).trim();
  if (!sample) return null;

  const scores: Score[] = LANGUAGES.map((language) => ({
    code: language.code,
    points: 0,
    dictionaryPoints: 0,
    textPoints: 0,
  }));

  for (const score of scores) {
    score.dictionaryPoints = dictionaryScore(sample, score.code);
    score.points += score.dictionaryPoints;
  }

  const generic = detectLanguage(sample);
  if (generic && isLangCode(generic.code)) {
    const score = scores.find((item) => item.code === generic.code);
    if (score) {
      score.textPoints = 6 + generic.confidence * 4;
      score.points += score.textPoints;
    }
  }

  scores.sort((a, b) => b.points - a.points);
  const best = scores[0];
  const runnerUp = scores[1];
  if (!best || best.points < 4) return null;
  if (runnerUp && best.points - runnerUp.points < 2) return null;

  const language = getLanguage(best.code);

  const margin = best.points - (runnerUp?.points ?? 0);
  const confidence = Math.min(
    0.98,
    0.45 + Math.min(0.3, margin / 20) + Math.min(0.2, best.points / 40),
  );
  const evidence =
    best.textPoints > 0 && best.dictionaryPoints > 0
      ? "combined"
      : best.textPoints > 0
        ? "text"
        : "dictionary";

  return {
    code: best.code,
    label: language.label,
    confidence,
    evidence,
  };
}

/** Resolve Auto mode while preserving an explicit manual override. */
export function resolveSpamLanguage(
  text: string,
  selection: LanguageSelection,
): LanguageResolution {
  if (selection !== "auto") {
    return {
      code: selection,
      detection: null,
      automatic: false,
      fallback: false,
    };
  }

  const detection = detectSpamLanguage(text);
  return {
    code: detection?.code ?? "en",
    detection,
    automatic: true,
    fallback: detection === null,
  };
}
