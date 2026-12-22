/**
 * Inbox-safe rewriting for spam-flagged creatives. Replaces dictionary terms
 * with the selected language pack's editorial alternatives, then calms
 * shouting, punctuation and emoji. HTML input is returned as full HTML and
 * only visible text nodes are edited; attributes, links, scripts and styles
 * are not rewritten.
 *
 * Pure functions - no network and no storage.
 */

import { analyzeSpam, type SpamReport } from "./check";
import {
  findTermMatches,
  getLanguage,
  type CompiledLanguage,
  type TermMatch,
} from "./dictionaries";
import { applyToHtmlTextNodes, extractHtmlText } from "@/lib/html-text";

export interface Substitution {
  from: string;
  to: string;
  kind: "vocabulary" | "case" | "punctuation" | "emoji" | "spacing";
}

export interface CleanResult {
  /** Rewritten creative - full HTML for HTML input, plain text otherwise. */
  text: string;
  changes: Substitution[];
  before: SpamReport;
  after: SpamReport;
}

const LETTER_WORD_RE = /\p{L}+/gu;
const EMOJI_SEQUENCE_RE = /\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*/gu;
const PUNCTUATION_RUN_RE = /[!?]{2,}/g;

function isShoutedWord(word: string): boolean {
  const letters = [...word].filter((character) => /\p{L}/u.test(character));
  return (
    letters.length >= 3 &&
    letters.some((character) => character !== character.toLocaleLowerCase()) &&
    letters.every((character) => character === character.toLocaleUpperCase())
  );
}

function sentenceCaseWord(word: string): string {
  const lower = word.toLocaleLowerCase();
  return lower.charAt(0).toLocaleUpperCase() + lower.slice(1);
}

/** Keep the source's leading capital without reproducing all-caps shouting. */
function matchCase(source: string, replacement: string): string {
  const first = source.charAt(0);
  if (first && first === first.toLocaleUpperCase() && first !== first.toLocaleLowerCase()) {
    return replacement.charAt(0).toLocaleUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function replaceMatches(
  segment: string,
  matches: TermMatch[],
  changes: Substitution[],
): string {
  let out = "";
  let cursor = 0;
  for (const match of matches) {
    const replacement = match.entry.replacement;
    if (!replacement) continue;
    const from = segment.slice(match.start, match.end);
    const to = matchCase(from, replacement);
    out += segment.slice(cursor, match.start) + to;
    cursor = match.end;
    if (from !== to) changes.push({ from, to, kind: "vocabulary" });
  }
  return cursor === 0 ? segment : out + segment.slice(cursor);
}

function createRewriter(language: CompiledLanguage) {
  const changes: Substitution[] = [];
  let exclamationSeen = false;

  function convert(segment: string): string {
    let out = replaceMatches(segment, findTermMatches(segment, language), changes);

    out = out.replace(LETTER_WORD_RE, (word) => {
      if (!isShoutedWord(word)) return word;
      const to = sentenceCaseWord(word);
      if (to !== word) changes.push({ from: word, to, kind: "case" });
      return to;
    });

    out = out.replace(PUNCTUATION_RUN_RE, (run) => {
      const to = run.includes("?") ? "?" : "!";
      if (to !== run) changes.push({ from: run, to, kind: "punctuation" });
      return to;
    });

    out = out.replace(/!/g, (mark) => {
      if (!exclamationSeen) {
        exclamationSeen = true;
        return mark;
      }
      changes.push({ from: mark, to: ".", kind: "punctuation" });
      return ".";
    });

    out = out.replace(EMOJI_SEQUENCE_RE, (emoji) => {
      changes.push({ from: emoji, to: "", kind: "emoji" });
      return "";
    });

    return out.replace(/ {2,}/g, (spaces) => {
      changes.push({ from: spaces, to: " ", kind: "spacing" });
      return " ";
    });
  }

  return { convert, changes };
}

export function cleanCreative(
  input: string,
  isHtml = false,
  languageCode = "en",
): CleanResult {
  const language = getLanguage(languageCode);
  const before = analyzeSpam(
    isHtml ? extractHtmlText(input) : input,
    isHtml ? input : undefined,
    language.code,
  );
  const { convert, changes } = createRewriter(language);
  const text = isHtml ? applyToHtmlTextNodes(input, convert) : convert(input);
  const after = analyzeSpam(
    isHtml ? extractHtmlText(text) : text,
    isHtml ? text : undefined,
    language.code,
  );
  return { text, changes, before, after };
}
