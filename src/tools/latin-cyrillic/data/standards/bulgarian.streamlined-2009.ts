import type { TransliterationStandard } from "../../engine/types";

/** Bulgarian Official Streamlined System — the 2009 Romanization Law. */
export const bulgarianStreamlined2009: TransliterationStandard = {
  meta: {
    id: "bg-streamlined-2009",
    name: "Streamlined System (2009)",
    language: "Bulgarian",
    languageTag: "bg",
    authority: "National Assembly (Romanization Law)",
    year: 2009,
    reversible: false,
    defaultDirection: "cyrillic-to-latin",
    notes:
      "Law-based system (Danchev lineage): щ→sht, ъ→a, ь→y. Used on Bulgarian identity cards and street signs.",
  },
  l2c: {
    greedyRules: [
      { from: "sht", to: "щ" },
      { from: "sh", to: "ш" },
      { from: "ch", to: "ч" },
      { from: "zh", to: "ж" },
      { from: "kh", to: "х" },
      { from: "ts", to: "ц" },
      { from: "yu", to: "ю" },
      { from: "ya", to: "я" },
    ],
    characterMap: {
      a: "а", b: "б", v: "в", g: "г", d: "д", e: "е", z: "з",
      i: "и", j: "й", k: "к", l: "л", m: "м", n: "н", o: "о",
      p: "п", r: "р", s: "с", t: "т", u: "у", f: "ф", h: "х",
      c: "ц", w: "в", x: "кс", y: "й",
    },
  },
  c2l: {
    characterMap: {
      а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh",
      з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n",
      о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
      х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "sht",
      ъ: "a", ь: "y", ю: "yu", я: "ya",
    },
  },
  casePreservation: { styles: ["lower", "title", "upper"] },
  ambiguities: [
    { sequence: "a", candidates: ["а", "ъ"], note: "ъ→a collides with а→a" },
    { sequence: "y", candidates: ["й", "ь"], note: "ь→y collides with й→y" },
    { sequence: "sh", candidates: ["ш", "с+х"], note: "ш vs с+х" },
  ],
};
