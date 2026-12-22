import { twinOf, type HomoglyphScope } from "./homoglyphs";
import {
  findProtectedRanges,
  intersectsProtected,
} from "@/lib/protected-tokens";

export type NormalizeStrategy = "auto" | "force-cyrillic" | "force-latin";

export interface NormalizeResult {
  output: string;
  wordsFixed: number;
}

const WORD_RE = /[\p{L}\p{M}][\p{L}\p{M}'\u2019-]*/gu;

function classifyWord(word: string): { latin: number; cyrillic: number } {
  let latin = 0;
  let cyrillic = 0;
  for (const ch of word) {
    const code = ch.codePointAt(0) ?? 0;
    if (
      (code >= 0x41 && code <= 0x5a) ||
      (code >= 0x61 && code <= 0x7a) ||
      (code >= 0xc0 && code <= 0x24f) ||
      (code >= 0x1e00 && code <= 0x1eff)
    ) {
      latin += 1;
    } else if (code >= 0x400 && code <= 0x52f) {
      cyrillic += 1;
    }
  }
  return { latin, cyrillic };
}

/**
 * Resolve rogue lookalikes: in every mixed-script word, convert the
 * minority-script lookalike letters to the word's dominant script
 * (or the forced target). Script-unique letters stay untouched.
 */
export function normalizeText(
  text: string,
  strategy: NormalizeStrategy,
  scope: HomoglyphScope,
): NormalizeResult {
  let wordsFixed = 0;
  const protectedRanges = findProtectedRanges(text);

  const output = text.replace(WORD_RE, (word, offset: number) => {
    // Placeholder tokens like [username] are never normalized.
    if (intersectsProtected(protectedRanges, offset, offset + word.length)) {
      return word;
    }
    const { latin, cyrillic } = classifyWord(word);
    if (latin === 0 || cyrillic === 0) return word;

    let toCyrillic: boolean;
    if (strategy === "force-cyrillic") toCyrillic = true;
    else if (strategy === "force-latin") toCyrillic = false;
    else toCyrillic = cyrillic > latin;

    let changed = false;
    let fixed = "";
    for (const ch of word) {
      const info = twinOf(ch, scope);
      if (!info) {
        fixed += ch;
        continue;
      }
      if (toCyrillic && info.direction === "latin-to-cyrillic") {
        fixed += info.twin;
        changed = true;
      } else if (!toCyrillic && info.direction === "cyrillic-to-latin") {
        fixed += info.twin;
        changed = true;
      } else {
        fixed += ch;
      }
    }
    if (changed) wordsFixed += 1;
    return fixed;
  });

  return { output, wordsFixed };
}
