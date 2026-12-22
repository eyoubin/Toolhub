import type { TransliterationStandard } from "../../engine/types";

export const ukrainianBgnPcgn: TransliterationStandard = {
  meta: {
    id: "ua-bgn-pcgn",
    name: "BGN/PCGN (1965)",
    language: "Ukrainian",
    languageTag: "uk",
    authority: "US Board on Geographic Names / Permanent Committee on Geographical Names",
    year: 1965,
    reversible: false,
    defaultDirection: "cyrillic-to-latin",
    notes:
      "Anglophone cartographic system: г→h, ґ→g, х→kh, і→i, ї→yi, є→ye, й→y, ю→yu, я→ya everywhere (no positional rules).",
  },
  l2c: {
    greedyRules: [
      { from: "yi", to: "ї" },
      { from: "ye", to: "є" },
      { from: "yu", to: "ю" },
      { from: "ya", to: "я" },
      { from: "zh", to: "ж" },
      { from: "sh", to: "ш" },
      { from: "ch", to: "ч" },
      { from: "shch", to: "щ" },
      { from: "kh", to: "х" },
      { from: "ts", to: "ц" },
    ],
    characterMap: {
      a: "а", b: "б", v: "в", g: "ґ", h: "г", d: "д", e: "е",
      z: "з", i: "і", y: "й", j: "й", k: "к", l: "л", m: "м",
      n: "н", o: "о", p: "п", r: "р", s: "с", t: "т", u: "у",
      f: "ф", c: "ц", w: "в", "'": "ʼ",
    },
  },
  c2l: {
    characterMap: {
      а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e",
      ж: "zh", и: "y", і: "i", ї: "yi", й: "y", к: "k", л: "l",
      м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t",
      у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh",
      щ: "shch", ь: "'", ю: "yu", я: "ya", є: "ye", "'": "'",
    },
  },
  casePreservation: { styles: ["lower", "title", "upper"] },
  ambiguities: [
    { sequence: "y", candidates: ["й", "и"], note: "й→y (BGN) vs и→y (2010)" },
    { sequence: "g", candidates: ["ґ", "г"], note: "ґ→g; г→h" },
  ],
};
