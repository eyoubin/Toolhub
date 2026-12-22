/**
 * Spam-trigger analysis for email creatives. Pure functions over plain text
 * plus an optional HTML string for markup-specific signals.
 *
 * The score is heuristic (0-100), not a delivery guarantee. Vocabulary comes
 * from the selected language pack; structural signals work for every language.
 */

import {
  findTermMatches,
  getLanguage,
  type DictionaryEntry,
  type LangCode,
  type TermMatch,
} from "./dictionaries";

export type { LangCode };

export interface RuleHit {
  id: string;
  label: string;
  /** Points per occurrence. */
  weight: number;
  count: number;
  /** Weight * count, capped at cap. */
  points: number;
  /** Unique matched samples, up to 8. */
  samples: string[];
  tip: string;
}

export interface HtmlSignals {
  images: number;
  textChars: number;
  shorteners: string[];
  tinyFonts: number;
  redText: number;
  hiddenText: number;
  base64Images: number;
}

export interface HighlightSpan {
  start: number;
  end: number;
  ruleId: string;
}

/** A matched vocabulary item, including its dictionary provenance. */
export interface VocabularyHit {
  term: string;
  category: DictionaryEntry["category"];
  source: string;
  start: number;
  end: number;
}

export interface SpamReport {
  /** 0-100, higher = riskier. */
  score: number;
  level: "low" | "medium" | "high";
  wordCount: number;
  language: LangCode;
  hits: RuleHit[];
  highlights: HighlightSpan[];
  vocabulary: VocabularyHit[];
  htmlSignals?: HtmlSignals;
}

const LINK_SHORTENERS: readonly string[] = [
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "is.gd",
  "ow.ly",
  "buff.ly",
  "rebrand.ly",
  "cutt.ly",
  "shorturl.at",
  "tiny.cc",
  "rb.gy",
  "bl.ink",
];

interface RuleDef {
  id: string;
  label: string;
  weight: number;
  cap: number;
  tip: string;
}

const RULES: Record<string, RuleDef> = {
  triggerWords: {
    id: "triggerWords",
    label: "Spam trigger words",
    weight: 4,
    cap: 28,
    tip: "Reword commercial pressure, exaggerated claims and suspicious words naturally.",
  },
  spamPhrases: {
    id: "spamPhrases",
    label: "Spam phrases",
    weight: 6,
    cap: 30,
    tip: "Whole phrases carry more weight than single words - rephrase them naturally.",
  },
  allCaps: {
    id: "allCaps",
    label: "ALL-CAPS words",
    weight: 3,
    cap: 15,
    tip: "Writing in capitals reads as shouting to filters and humans - use normal case instead.",
  },
  exclamations: {
    id: "exclamations",
    label: "Exclamation marks",
    weight: 1,
    cap: 10,
    tip: "Keep at most one exclamation mark - professional mail rarely needs more.",
  },
  repeatedPunctuation: {
    id: "repeatedPunctuation",
    label: "Repeated punctuation (!!! ??? ?!)",
    weight: 3,
    cap: 12,
    tip: "Replace punctuation runs with one appropriate mark.",
  },
  moneySymbols: {
    id: "moneySymbols",
    label: "Currency amounts",
    weight: 2,
    cap: 8,
    tip: "Many amounts read as promotional spam - keep only the prices recipients need.",
  },
  emojis: {
    id: "emojis",
    label: "Emoji count",
    weight: 1,
    cap: 8,
    tip: "A few emojis are fine; heavy emoji use is a bulk-mail signal.",
  },
  shorteners: {
    id: "shorteners",
    label: "Link shorteners",
    weight: 5,
    cap: 15,
    tip: "Shortened URLs hide the destination - use your real tracking domain instead.",
  },
  imageHeavy: {
    id: "imageHeavy",
    label: "Image-heavy, text-poor",
    weight: 10,
    cap: 10,
    tip: "Keep enough readable text for recipients and filters.",
  },
  tinyFonts: {
    id: "tinyFonts",
    label: "Tiny fonts (< 10px)",
    weight: 4,
    cap: 12,
    tip: "Keep body copy at least 12px and legal copy readable.",
  },
  redText: {
    id: "redText",
    label: "Pure red text",
    weight: 4,
    cap: 8,
    tip: "Use a calmer brand accent instead of pure red for body copy.",
  },
  hiddenText: {
    id: "hiddenText",
    label: "Hidden / invisible text",
    weight: 10,
    cap: 20,
    tip: "Remove hidden keyword blocks and invisible copy.",
  },
  tooManyLinks: {
    id: "tooManyLinks",
    label: "Excessive link count",
    weight: 6,
    cap: 12,
    tip: "Trim the creative to the links recipients actually need.",
  },
};

const WORD_RE = /[\p{L}\p{N}'’-]+/gu;
const LETTER_WORD_RE = /\p{L}+/gu;
const REPEATED_PUNCT_RE = /[!?]{2,}/g;
const MONEY_RE = /[$€£¥]\s?\d|\d+(?:[.,]\d+)?\s?(?:usd|eur|gbp)/gi;
const EMOJI_RE = /\p{Extended_Pictographic}/gu;
const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

export function extractEmails(text: string): string[] {
  const found = text.match(EMAIL_RE) ?? [];
  return [...new Set(found.map((email) => email.toLowerCase()))];
}

function collect(
  text: string,
  re: RegExp,
  limit = 8,
): { count: number; samples: string[] } {
  const samples: string[] = [];
  let count = 0;
  for (const match of text.matchAll(re)) {
    count += 1;
    const value = match[0].trim();
    if (
      samples.length < limit &&
      !samples.some((sample) => sample.toLocaleLowerCase() === value.toLocaleLowerCase())
    ) {
      samples.push(value);
    }
  }
  return { count, samples };
}

function hit(rule: RuleDef, count: number, samples: string[]): RuleHit | null {
  if (count === 0) return null;
  return {
    id: rule.id,
    label: rule.label,
    weight: rule.weight,
    count,
    points: Math.min(rule.weight * count, rule.cap),
    samples,
    tip: rule.tip,
  };
}

function isShoutedWord(word: string): boolean {
  const letters = [...word].filter((character) => /\p{L}/u.test(character));
  return (
    letters.length >= 3 &&
    letters.some((character) => character !== character.toLocaleLowerCase()) &&
    letters.every((character) => character === character.toLocaleUpperCase())
  );
}

function collectShoutedWords(text: string): {
  count: number;
  samples: string[];
  spans: HighlightSpan[];
} {
  const samples: string[] = [];
  const spans: HighlightSpan[] = [];
  for (const match of text.matchAll(LETTER_WORD_RE)) {
    if (!isShoutedWord(match[0])) continue;
    const start = match.index ?? 0;
    spans.push({ start, end: start + match[0].length, ruleId: "allCaps" });
    if (
      samples.length < 8 &&
      !samples.some((sample) => sample.toLocaleLowerCase() === match[0].toLocaleLowerCase())
    ) {
      samples.push(match[0]);
    }
  }
  return { count: spans.length, samples, spans };
}

function uniqueSamples(text: string, matches: TermMatch[]): string[] {
  const samples: string[] = [];
  for (const match of matches) {
    const sample = text.slice(match.start, match.end);
    if (
      samples.length < 8 &&
      !samples.some((value) => value.toLocaleLowerCase() === sample.toLocaleLowerCase())
    ) {
      samples.push(sample);
    }
  }
  return samples;
}

function hostnameMatchesShortener(hostname: string): string | undefined {
  const normalized = hostname.toLowerCase().replace(/^www\./, "");
  return LINK_SHORTENERS.find(
    (shortener) => normalized === shortener || normalized.endsWith(`.${shortener}`),
  );
}

function shortenersInHtml(doc: Document): string[] {
  const shorteners: string[] = [];
  for (const anchor of doc.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    try {
      const url = new URL(anchor.getAttribute("href") ?? "", "https://example.invalid/");
      const shortener = hostnameMatchesShortener(url.hostname);
      if (shortener) shorteners.push(shortener);
    } catch {
      // Invalid URLs are handled by mail clients and are not shortener evidence.
    }
  }
  return shorteners;
}

function inlineStyleNumber(style: string, property: string): number | undefined {
  const match = new RegExp(`${property}\\s*:\\s*(-?(?:\\d+(?:\\.\\d+)?|\\.\\d+))px`, "i")
    .exec(style);
  return match ? Number.parseFloat(match[1] as string) : undefined;
}

function isPureRed(style: string): boolean {
  return /(?:^|;)\s*color\s*:\s*(?:#(?:f00|ff0000)\b|red\b|rgb\(\s*255\s*,\s*0\s*,\s*0\s*\))/i
    .test(style);
}

function isHiddenElement(element: Element): boolean {
  if (element.hasAttribute("hidden") || element.hasAttribute("inert")) return true;
  if (element.getAttribute("aria-hidden")?.toLowerCase() === "true") return true;
  const style = element.getAttribute("style") ?? "";
  if (/display\s*:\s*none/i.test(style) || /visibility\s*:\s*hidden/i.test(style)) {
    return true;
  }
  const fontSize = inlineStyleNumber(style, "font-size");
  return fontSize === 0;
}

export function analyzeHtmlSignals(html: string, textChars: number): HtmlSignals {
  if (typeof DOMParser === "undefined") {
    const shorteners = LINK_SHORTENERS.filter((shortener) =>
      new RegExp(`https?://(?:www\\.)?${shortener.replace(".", "\\.")}(?:[/:?#]|$)`, "gi")
        .test(html),
    );
    return {
      images: (html.match(/<img\b/gi) ?? []).length,
      textChars,
      shorteners,
      tinyFonts: (html.match(/font-size\s*:\s*(?:\d+(?:\.\d+)?|\.\d+)px/gi) ?? [])
        .filter((value) => (Number.parseFloat(value.split(":")[1] as string) || 0) < 10)
        .length,
      redText: (html.match(/color\s*:\s*(?:#(?:f00|ff0000)\b|red\b)/gi) ?? []).length,
      hiddenText:
        (html.match(/display\s*:\s*none/gi) ?? []).length +
        (html.match(/visibility\s*:\s*hidden/gi) ?? []).length,
      base64Images: (html.match(/src\s*=\s*["']data:image/gi) ?? []).length,
    };
  }

  const doc = new DOMParser().parseFromString(html, "text/html");
  const styled = [...doc.querySelectorAll<HTMLElement>("[style]")];
  return {
    images: doc.querySelectorAll("img").length,
    textChars,
    shorteners: shortenersInHtml(doc),
    tinyFonts: styled.filter((element) => {
      const fontSize = inlineStyleNumber(element.getAttribute("style") ?? "", "font-size");
      return fontSize !== undefined && fontSize < 10;
    }).length,
    redText: styled.filter((element) => isPureRed(element.getAttribute("style") ?? "")).length,
    hiddenText: [...doc.querySelectorAll("*")].filter(isHiddenElement).length,
    base64Images: doc.querySelectorAll('img[src^="data:image"]').length,
  };
}

function mergeHighlightSpans(spans: HighlightSpan[]): HighlightSpan[] {
  const sorted = spans
    .filter((span) => span.end > span.start)
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: HighlightSpan[] = [];
  for (const span of sorted) {
    const last = merged[merged.length - 1];
    if (last && span.start < last.end) continue;
    merged.push(span);
  }
  return merged;
}

function termWordCount(term: string): number {
  return (term.match(WORD_RE) ?? []).length;
}

function sourceText(text: string, match: TermMatch): string {
  return text.slice(match.start, match.end);
}

function vocabularyHits(text: string, matches: TermMatch[]): VocabularyHit[] {
  return matches.map((match) => ({
    term: sourceText(text, match),
    category: match.entry.category,
    source: match.entry.source,
    start: match.start,
    end: match.end,
  }));
}

export function analyzeSpam(
  plainText: string,
  html?: string,
  languageCode = "en",
): SpamReport {
  const language = getLanguage(languageCode);
  const wordCount = (plainText.match(WORD_RE) ?? []).length;
  const hits: RuleHit[] = [];
  const highlights: HighlightSpan[] = [];

  const push = (candidate: RuleHit | null) => {
    if (candidate) hits.push(candidate);
  };

  const termMatches = findTermMatches(plainText, language);
  const vocabulary = vocabularyHits(plainText, termMatches);
  const phraseMatches = termMatches.filter((match) => termWordCount(match.entry.term) > 1);
  const wordMatches = termMatches.filter((match) => termWordCount(match.entry.term) === 1);

  push(
    hit(
      RULES.triggerWords as RuleDef,
      wordMatches.length,
      uniqueSamples(plainText, wordMatches),
    ),
  );
  push(
    hit(
      RULES.spamPhrases as RuleDef,
      phraseMatches.length,
      uniqueSamples(plainText, phraseMatches),
    ),
  );
  for (const match of termMatches) {
    highlights.push({
      start: match.start,
      end: match.end,
      ruleId: termWordCount(match.entry.term) > 1 ? "spamPhrases" : "triggerWords",
    });
  }

  const shouted = collectShoutedWords(plainText);
  push(hit(RULES.allCaps as RuleDef, shouted.count, shouted.samples));
  highlights.push(...shouted.spans);

  const exclamations = (plainText.match(/!/g) ?? []).length;
  push(hit(RULES.exclamations as RuleDef, exclamations, ["!"]));

  const repeated = collect(plainText, REPEATED_PUNCT_RE);
  push(hit(RULES.repeatedPunctuation as RuleDef, repeated.count, repeated.samples));

  const money = collect(plainText, MONEY_RE);
  push(hit(RULES.moneySymbols as RuleDef, money.count, money.samples));

  const emojis = collect(plainText, EMOJI_RE);
  push(hit(RULES.emojis as RuleDef, emojis.count, emojis.samples));

  let htmlSignals: HtmlSignals | undefined;
  if (html) {
    htmlSignals = analyzeHtmlSignals(html, plainText.length);
    push(hit(RULES.shorteners as RuleDef, htmlSignals.shorteners.length, htmlSignals.shorteners));
    if (htmlSignals.images >= 3 && plainText.trim().length < 200) {
      push(
        hit(RULES.imageHeavy as RuleDef, 1, [
          `${htmlSignals.images} images / ${plainText.trim().length} chars`,
        ]),
      );
    }
    push(hit(RULES.tinyFonts as RuleDef, htmlSignals.tinyFonts, []));
    push(hit(RULES.redText as RuleDef, htmlSignals.redText, []));
    push(hit(RULES.hiddenText as RuleDef, htmlSignals.hiddenText, []));

    const linkCount =
      typeof DOMParser === "undefined"
        ? (html.match(/<a\b/gi) ?? []).length
        : new DOMParser().parseFromString(html, "text/html").querySelectorAll("a[href]").length;
    if (wordCount > 0 && linkCount > 0 && linkCount * 20 > wordCount) {
      push(hit(RULES.tooManyLinks as RuleDef, 1, [`${linkCount} links / ${wordCount} words`]));
    }
  }

  hits.sort((a, b) => b.points - a.points);
  const rawScore = hits.reduce((sum, item) => sum + item.points, 0);
  const score = Math.min(100, Math.round((rawScore / 150) * 100));
  const level = score < 20 ? "low" : score < 45 ? "medium" : "high";

  return {
    score,
    level,
    wordCount,
    language: language.code,
    hits,
    highlights: mergeHighlightSpans(highlights),
    vocabulary,
    htmlSignals,
  };
}
