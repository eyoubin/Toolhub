import type { TransliterationStandard } from "../../engine/types";

export const russianBgnPcgn: TransliterationStandard = {
  meta: {
    id: "ru-bgn-pcgn",
    name: "BGN/PCGN (1947)",
    language: "Russian",
    languageTag: "ru",
    authority: "US Board on Geographic Names / Permanent Committee on Geographical Names",
    year: 1947,
    reversible: false,
    defaultDirection: "cyrillic-to-latin",
    notes:
      "Anglophone cartographic standard. й→y; е→ye word-initially and after vowels.",
  },
  l2c: {
    greedyRules: [
      { from: "shch", to: "щ" },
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
      y: "ы", "'": "ь",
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
    contextRules: [
      {
        from: "е",
        to: "ye",
        before: "(^|\\s|[\\p{P}\\p{S}])",
        note: "word-initial е → ye (Yevgeny)",
      },
      {
        from: "е",
        to: "ye",
        before: "[аеёиоуыэюя]",
        note: "post-vocalic е → ye",
      },
    ],
  },
  casePreservation: { styles: ["lower", "title", "upper"] },
  ambiguities: [
    { sequence: "y", candidates: ["ы", "й"], note: "ы (BGN/PCGN) vs й" },
    { sequence: "ts", candidates: ["ц", "тс"], note: "ц vs т+с" },
    { sequence: "kh", candidates: ["х", "кх"], note: "х vs к+х" },
  ],
};
