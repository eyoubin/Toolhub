import type { TransliterationStandard } from "../../engine/types";

/** De-facto keyboard/chat translit (translit.ru style). */
export const russianInformal: TransliterationStandard = {
  meta: {
    id: "ru-informal",
    name: "Informal Keyboard / Chat",
    language: "Russian",
    languageTag: "ru",
    authority: "Community convention",
    year: 1990,
    reversible: false,
    defaultDirection: "latin-to-cyrillic",
    notes:
      "The chat-era de-facto standard: zh, sh, shch, ya, yo, yu. Highly ambiguous by design (h→kh, c→s, y→j).",
  },
  l2c: {
    greedyRules: [
      { from: "shch", to: "щ" },
      { from: "sch", to: "щ" },
      { from: "yo", to: "ё" },
      { from: "yu", to: "ю" },
      { from: "ya", to: "я" },
      { from: "zh", to: "ж" },
      { from: "sh", to: "ш" },
      { from: "ch", to: "ч" },
      { from: "kh", to: "х" },
      { from: "ts", to: "ц" },
      { from: "''", to: "ъ" },
    ],
    characterMap: {
      a: "а", b: "б", v: "в", g: "г", d: "д", e: "е", z: "з",
      i: "и", j: "й", k: "к", l: "л", m: "м", n: "н", o: "о",
      p: "п", r: "р", s: "с", t: "т", u: "у", f: "ф", h: "х",
      w: "в", x: "х", c: "с", y: "й", "'": "ь",
    },
  },
  c2l: {
    characterMap: {
      а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo",
      ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
      н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u",
      ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch",
      ъ: "''", ы: "y", ь: "'", э: "e", ю: "yu", я: "ya",
    },
  },
  casePreservation: { styles: ["lower", "title", "upper"] },
  ambiguities: [
    { sequence: "y", candidates: ["й", "ы"], note: "й (informal) vs ы (GOST)" },
    { sequence: "h", candidates: ["х", "г"], note: "х vs г (informal g)" },
    { sequence: "c", candidates: ["с", "ц", "к"], note: "varies: s / ts / k" },
    { sequence: "sch", candidates: ["щ", "ш+ч"], note: "щ vs sh+ch" },
  ],
};
