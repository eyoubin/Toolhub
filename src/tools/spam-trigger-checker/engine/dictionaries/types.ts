/**
 * Shared shapes for the spam-trigger dictionaries.
 *
 * Every entry records where it came from. The English pack keeps two
 * separate provenances: literal terms lifted from published Apache
 * SpamAssassin rules, and widely-circulated commercial-trigger vocabulary
 * that has no single citable file. The other packs are translations of that
 * English vocabulary, and each entry says so. Nothing is presented as a
 * native-language corpus that was never published.
 */

export type SpamCategory =
  | "finance"
  | "health"
  | "fraud"
  | "urgency"
  | "marketing"
  | "removal";

export interface DictionaryEntry {
  /** Matched case-insensitively on whole words. */
  term: string;
  category: SpamCategory;
  /** Provenance, shown in the UI. Never empty. */
  source: string;
  /**
   * Inbox-safe wording used by "Clean for inbox", in the same language as
   * `term`. Deliberately absent for medical, adult and gambling terms, where a
   * synonym would change what the ad actually promises — those are flagged
   * but left for the user to decide.
   */
  replacement?: string;
}

export type LangCode = "en" | "nl" | "da" | "sv" | "fr";

export interface LanguageMeta {
  code: LangCode;
  /** Name in that language. */
  label: string;
}

/** Packs offered in the UI, in this order. Counts come from the registry. */
export const LANGUAGES: readonly LanguageMeta[] = [
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
  { code: "nl", label: "Nederlands" },
  { code: "da", label: "Dansk" },
  { code: "sv", label: "Svenska" },
];

/** Provenance labels used by `DictionaryEntry.source`. */
export const SOURCE_SA = "Apache SpamAssassin rules (Apache-2.0)";
export const SOURCE_INDUSTRY = "Commercial email-trigger vocabulary (industry consensus)";
export const SOURCE_TRANSLATED = "Translation of the English trigger pack";

