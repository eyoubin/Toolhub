import type { TransliterationStandard } from "../../engine/types";

/**
 * Ukrainian national system, Cabinet of Ministers Resolution No. 55 (2010).
 * C2L follows the official table (г→h, і→i, ї→i/yi, й→i, ю→iu/yu, я→ia/ya).
 * L2C is the practical inverse and is inherently approximate (і/ї/й collide).
 */
export const ukrainianNational2010: TransliterationStandard = {
  meta: {
    id: "ua-national-2010",
    name: "National 2010 (Resolution No. 55)",
    language: "Ukrainian",
    languageTag: "uk",
    authority: "Cabinet of Ministers of Ukraine",
    year: 2010,
    reversible: false,
    defaultDirection: "cyrillic-to-latin",
    notes:
      "Official passport/geography system: Kyiv, Kharkiv, Yurii, Mariia. Word-initial я/ю/є/ї → ya/yu/ye/yi; elsewhere ia/iu/ie/i.",
  },
  l2c: {
    greedyRules: [
      { from: "yi", to: "ї" },
      { from: "ye", to: "є" },
      { from: "yu", to: "ю" },
      { from: "ia", to: "я" },
      { from: "ya", to: "я" },
      { from: "ie", to: "є" },
      { from: "iu", to: "ю" },
      { from: "zh", to: "ж" },
      { from: "sh", to: "ш" },
      { from: "ch", to: "ч" },
      { from: "sch", to: "щ" },
      { from: "shch", to: "щ" },
      { from: "kh", to: "х" },
      { from: "ts", to: "ц" },
    ],
    characterMap: {
      a: "а", b: "б", v: "в", g: "ґ", h: "г", d: "д", e: "е",
      z: "з", i: "і", y: "и", j: "й", k: "к", l: "л", m: "м",
      n: "н", o: "о", p: "п", r: "р", s: "с", t: "т", u: "у",
      f: "ф", c: "ц", w: "в", x: "кс", "'": "ʼ",
    },
  },
  c2l: {
    characterMap: {
      а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e",
      ж: "zh", з: "z", и: "y", і: "i", ї: "i", й: "i", к: "k", л: "l",
      м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t",
      у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh",
      щ: "sch", ь: "'", ю: "iu", я: "ia", є: "ie", "'": "'",
    },
    contextRules: [
      {
        from: "ї",
        to: "yi",
        before: "(^|\\s|[\\p{P}\\p{S}])",
        note: "word-initial ї → yi (Yizhak)",
      },
      {
        from: "є",
        to: "ye",
        before: "(^|\\s|[\\p{P}\\p{S}])",
        note: "word-initial є → ye (Yenakiieve)",
      },
      {
        from: "ю",
        to: "yu",
        before: "(^|\\s|[\\p{P}\\p{S}])",
        note: "word-initial ю → yu (Yurii starts with Yu)",
      },
      {
        from: "я",
        to: "ya",
        before: "(^|\\s|[\\p{P}\\p{S}])",
        note: "word-initial я → ya (Yalta)",
      },
    ],
  },
  casePreservation: { styles: ["lower", "title", "upper"] },
  ambiguities: [
    {
      sequence: "i",
      candidates: ["і", "ї", "й"],
      note: "2010 maps і, non-initial ї and й all to i",
    },
    { sequence: "y", candidates: ["и", "й"], note: "и→y; word-initial й/я variants" },
    { sequence: "g", candidates: ["ґ", "г"], note: "ґ→g; г→h" },
  ],
};
