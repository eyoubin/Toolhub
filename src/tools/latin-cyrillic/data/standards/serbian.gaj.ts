import type { RuleSet, TransliterationStandard } from "../../engine/types";

/**
 * Gaj's Latin abeceda ↔ Serbian Cyrillic — perfectly bidirectional.
 * Exported twice: with diacritics (đ, ž, č, ć, š) and the ASCII fallback
 * (dj, z, c, c, s) driven by the same tables.
 */

function serbianRules(diacritics: boolean): { l2c: RuleSet; c2l: RuleSet } {
  return {
    l2c: {
      greedyRules: [
        { from: "dž", to: "џ" },
        { from: "lj", to: "љ" },
        { from: "nj", to: "њ" },
        ...(diacritics
          ? []
          : [
              { from: "dj", to: "ђ" as const },
              { from: "dz", to: "џ" as const },
            ]),
      ],
      characterMap: diacritics
        ? {
            a: "а", b: "б", c: "ц", č: "ч", ć: "ћ", d: "д",
            đ: "ђ", e: "е", f: "ф", g: "г", h: "х", i: "и",
            j: "ј", k: "к", l: "л", m: "м", n: "н", o: "о",
            p: "п", r: "р", s: "с", š: "ш", t: "т", u: "у",
            v: "в", z: "з", ž: "ж",
          }
        : {
            a: "а", b: "б", c: "ц", d: "д", e: "е", f: "ф",
            g: "г", h: "х", i: "и", j: "ј", k: "к", l: "л",
            m: "м", n: "н", o: "о", p: "п", r: "р", s: "с",
            t: "т", u: "у", v: "в", z: "з",
          },
    },
    c2l: {
      characterMap: diacritics
        ? {
            а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "đ",
            е: "e", ж: "ž", з: "z", и: "i", ј: "j", к: "k",
            л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o",
            п: "p", р: "r", с: "s", т: "t", ћ: "ć", у: "u",
            ф: "f", х: "h", ц: "c", ч: "č", џ: "dž", ш: "š",
          }
        : {
            а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "dj",
            е: "e", ж: "z", з: "z", и: "i", ј: "j", к: "k",
            л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o",
            п: "p", р: "r", с: "s", т: "t", ћ: "c", у: "u",
            ф: "f", х: "h", ц: "c", ч: "c", џ: "dz", ш: "s",
          },
    },
  };
}

export const serbianGaj: TransliterationStandard = {
  meta: {
    id: "sr-gaj",
    name: "Gaj's Latin (with diacritics)",
    language: "Serbian",
    languageTag: "sr",
    authority: "Serbian standard practice (Vuković orthography)",
    year: 1830,
    reversible: true,
    defaultDirection: "cyrillic-to-latin",
    notes:
      "Serbian is officially bicameral-biscriptal: Gaj's Latin and Cyrillic map 1:1, so this round-trips losslessly.",
    },
  ...serbianRules(true),
  casePreservation: { styles: ["lower", "title", "upper"] },
};

export const serbianGajAscii: TransliterationStandard = {
  meta: {
    id: "sr-gaj-ascii",
    name: "Gaj's Latin (ASCII fallback)",
    language: "Serbian",
    languageTag: "sr",
    authority: "Serbian standard practice (ASCII variant)",
    year: 1990,
    reversible: false,
    defaultDirection: "latin-to-cyrillic",
    notes:
      "ASCII-only variant for chat/URLs: dj→ђ, dz→џ-type digraphs, c→ц/ч collapsed. Round-trip is lossy.",
  },
  ...serbianRules(false),
  casePreservation: { styles: ["lower", "title", "upper"] },
  ambiguities: [
    { sequence: "c", candidates: ["ц", "ч", "ћ"], note: "ASCII c covers ц, ч and ћ" },
    { sequence: "dz", candidates: ["џ", "з"], note: "џ vs д+з" },
  ],
};
