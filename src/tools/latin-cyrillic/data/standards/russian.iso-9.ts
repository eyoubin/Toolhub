import type { TransliterationStandard } from "../../engine/types";

/** ISO 9:1995 — univocal, fully reversible, one character per letter. */
export const russianIso9: TransliterationStandard = {
  meta: {
    id: "ru-iso-9",
    name: "ISO 9:1995",
    language: "Russian",
    languageTag: "ru",
    authority: "ISO",
    year: 1995,
    reversible: true,
    defaultDirection: "cyrillic-to-latin",
    notes:
      "Scientific univocal system: every Cyrillic letter has exactly one Latin counterpart. Round-trips losslessly but uses diacritics (ž, č, š, ŝ, è, û, â, ë).",
  },
  l2c: {
    characterMap: {
      a: "а", b: "б", v: "в", g: "г", d: "д", e: "е", ë: "ё",
      ž: "ж", z: "з", i: "и", j: "й", k: "к", l: "л", m: "м",
      n: "н", o: "о", p: "п", r: "р", s: "с", t: "т", u: "у",
      f: "ф", h: "х", c: "ц", č: "ч", š: "ш", ŝ: "щ",
      "″": "ъ", y: "ы", "′": "ь", è: "э", û: "ю", â: "я",
    },
  },
  c2l: {
    characterMap: {
      а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "ë",
      ж: "ž", з: "z", и: "i", й: "j", к: "k", л: "l", м: "m",
      н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u",
      ф: "f", х: "h", ц: "c", ч: "č", ш: "š", щ: "ŝ",
      ъ: "″", ы: "y", ь: "′", э: "è", ю: "û", я: "â",
    },
  },
  casePreservation: { styles: ["lower", "title", "upper"] },
};
