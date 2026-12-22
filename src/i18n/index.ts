import { en, type Dictionary } from "./dictionaries/en";

const dictionaries: Record<string, Dictionary> = { en };

export type Locale = keyof typeof dictionaries;

/** Resolve a dictionary by locale code; unknown locales fall back to English. */
export const getDictionary = (locale: string): Dictionary =>
  dictionaries[locale] ?? en;
