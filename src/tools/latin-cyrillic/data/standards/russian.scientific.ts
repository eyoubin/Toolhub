import type { TransliterationStandard } from "../../engine/types";

/** Scholarly (academic) transliteration, used in linguistics and libraries. */
export const russianScientific: TransliterationStandard = {
  meta: {
    id: "ru-scientific",
    name: "Scientific / Academic",
    language: "Russian",
    languageTag: "ru",
    authority: "Academic convention (ISO R 9 lineage)",
    year: 1930,
    reversible: false,
    defaultDirection: "cyrillic-to-latin",
    notes:
      "Linguistics convention: х→x, ц→c, щ→šč, ю→ju, я→ja. Not intended for passports or maps.",
  },
  l2c: {
    greedyRules: [
      { from: "šč", to: "щ" },
      { from: "ju", to: "ю" },
      { from: "ja", to: "я" },
    ],
    characterMap: {
      a: "а", b: "б", v: "в", g: "г", d: "д", e: "е", ë: "ё",
      ž: "ж", z: "з", i: "и", j: "й", k: "к", l: "л", m: "м",
      n: "н", o: "о", p: "п", r: "р", s: "с", t: "т", u: "у",
      f: "ф", x: "х", c: "ц", č: "ч", š: "ш", y: "ы",
      "″": "ъ", "′": "ь", è: "э",
    },
  },
  c2l: {
    characterMap: {
      а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "ë",
      ж: "ž", з: "z", и: "i", й: "j", к: "k", л: "l", м: "m",
      н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u",
      ф: "f", х: "x", ц: "c", ч: "č", ш: "š", щ: "šč",
      ъ: "″", ы: "y", ь: "′", э: "è", ю: "ju", я: "ja",
    },
  },
  casePreservation: { styles: ["lower", "title", "upper"] },
  ambiguities: [
    { sequence: "c", candidates: ["ц", "к"], note: "ц (scientific) vs к (before e/i)" },
    { sequence: "ju", candidates: ["ю", "йу"], note: "ю vs й+у" },
  ],
};
