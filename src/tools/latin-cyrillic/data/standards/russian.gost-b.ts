import type { TransliterationStandard } from "../../engine/types";

export const russianGostB: TransliterationStandard = {
  meta: {
    id: "ru-gost-b",
    name: "GOST 7.79-2000, System B",
    language: "Russian",
    languageTag: "ru",
    authority: "EASC (GOST 7.79-2000)",
    year: 2001,
    reversible: false,
    defaultDirection: "latin-to-cyrillic",
    notes:
      "Practical ASCII system. Lossy round-trip: ц→ts and т+с collide; е→e with ye in word-initial / post-vocalic position.",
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
      w: "в", x: "кс", c: "с", y: "й", "'": "ь",
    },
  },
  c2l: {
    characterMap: {
      а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo",
      ж: "zh", з: "z", и: "i", й: "j", к: "k", л: "l", м: "m",
      н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u",
      ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch",
      ъ: "''", ы: "y", ь: "'", э: "e", ю: "yu", я: "ya",
    },
    contextRules: [
      { from: "ье", to: "ye", note: "ье → ye (Dmitryevye)" },
      { from: "ья", to: "ya", note: "ья → ya" },
      { from: "ью", to: "yu", note: "ью → yu" },
      {
        from: "е",
        to: "ye",
        before: "(^|\\s|[\\p{P}\\p{S}])",
        note: "word-initial е → ye (Yekaterinburg)",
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
    {
      sequence: "ts",
      candidates: ["ц", "тс"],
      note: "ц (tsar → царь) vs т+с (parts → партс)",
    },
    {
      sequence: "yo",
      candidates: ["ё", "йо"],
      note: "ё (New York → Нью-Йорк uses йо)",
    },
    { sequence: "y", candidates: ["й", "ы"], note: "й (yod) vs ы" },
    { sequence: "h", candidates: ["х", "г"], note: "х (GOST B) vs г (informal)" },
    { sequence: "e", candidates: ["е", "э"], note: "е vs э both map to e" },
  ],
};
