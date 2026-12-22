export type SplitNumbering = "1/n" | "bracket" | "dot" | "none";

export interface SplitPost {
  index: number;
  total: number;
  body: string;
  text: string;
  charCount: number;
  hardSplit: boolean;
}

export type SplitResult =
  | { ok: true; posts: SplitPost[]; total: number; warnings: string[] }
  | { ok: false; error: string };

interface BodyChunk {
  body: string;
  hardSplit: boolean;
}

const whitespace = (char: string | undefined): boolean =>
  char !== undefined && /\s/u.test(char);

function prefixFor(
  index: number,
  total: number,
  numbering: SplitNumbering,
): string {
  if (numbering === "none") return "";
  if (numbering === "dot") return `${index + 1}. `;
  if (numbering === "bracket") return `[${index + 1}/${total}] `;
  return `${index + 1}/${total} `;
}

function paragraphBreak(
  chars: string[],
  start: number,
  capacity: number,
): { bodyEnd: number; nextStart: number } | null {
  let found: { bodyEnd: number; nextStart: number } | null = null;
  const limit = Math.min(chars.length, start + capacity);
  for (let index = start; index < limit; index += 1) {
    if (chars[index] !== "\n") continue;
    let cursor = index + 1;
    while (cursor < limit && (chars[cursor] === " " || chars[cursor] === "\t" || chars[cursor] === "\r")) {
      cursor += 1;
    }
    if (chars[cursor] === "\n") {
      found = { bodyEnd: index, nextStart: cursor + 1 };
      index = cursor;
    }
  }
  return found;
}

function sentenceBreak(
  chars: string[],
  start: number,
  capacity: number,
): { bodyEnd: number; nextStart: number } | null {
  let found: { bodyEnd: number; nextStart: number } | null = null;
  const limit = Math.min(chars.length, start + capacity);
  for (let index = start; index < limit; index += 1) {
    const char = chars[index];
    if ((char === "." || char === "!" || char === "?") && whitespace(chars[index + 1])) {
      found = { bodyEnd: index + 1, nextStart: index + 1 };
    }
  }
  return found;
}

function wordBreak(
  chars: string[],
  start: number,
  capacity: number,
): { bodyEnd: number; nextStart: number } | null {
  const limit = Math.min(chars.length, start + capacity);
  for (let index = limit - 1; index > start; index -= 1) {
    if (whitespace(chars[index])) {
      return { bodyEnd: index, nextStart: index };
    }
  }
  return null;
}

function splitBodies(
  chars: string[],
  limit: number,
  total: number,
  numbering: SplitNumbering,
): { ok: true; chunks: BodyChunk[] } | { ok: false; error: string } {
  const chunks: BodyChunk[] = [];
  let start = 0;

  while (start < chars.length) {
    while (whitespace(chars[start])) start += 1;
    if (start >= chars.length) break;

    const index = chunks.length;
    const capacity = limit - Array.from(prefixFor(index, total, numbering)).length;
    if (capacity < 1) {
      return {
        ok: false,
        error: "The character limit leaves no room for post text after numbering.",
      };
    }

    const remaining = chars.length - start;
    if (remaining <= capacity) {
      const body = chars.slice(start).join("").trimEnd();
      if (body) chunks.push({ body, hardSplit: false });
      break;
    }

    const paragraph = paragraphBreak(chars, start, capacity);
    const sentence = paragraph ? null : sentenceBreak(chars, start, capacity);
    const word = paragraph || sentence ? null : wordBreak(chars, start, capacity);
    const boundary = paragraph ?? sentence ?? word;

    if (boundary && boundary.bodyEnd > start) {
      const body = chars.slice(start, boundary.bodyEnd).join("").trimEnd();
      if (body) {
        chunks.push({ body, hardSplit: false });
        start = boundary.nextStart;
        continue;
      }
    }

    const body = chars.slice(start, start + capacity).join("");
    chunks.push({ body, hardSplit: true });
    start += capacity;
  }

  return { ok: true, chunks };
}

export function splitThread(
  text: string,
  options: { limit: number; numbering: SplitNumbering },
): SplitResult {
  const { limit, numbering } = options;
  if (!Number.isInteger(limit) || limit < 10) {
    return { ok: false, error: "Use a whole-number character limit of at least 10." };
  }
  if (!["1/n", "bracket", "dot", "none"].includes(numbering)) {
    return { ok: false, error: "Unknown numbering style." };
  }

  const chars = Array.from(text);
  if (chars.length === 0 || chars.every((char) => whitespace(char))) {
    return { ok: true, posts: [], total: 0, warnings: [] };
  }

  let total = 1;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const result = splitBodies(chars, limit, total, numbering);
    if (!result.ok) return result;
    if (result.chunks.length === total) {
      let hardSplits = 0;
      const posts = result.chunks.map((chunk, index) => {
        if (chunk.hardSplit) hardSplits += 1;
        const prefix = prefixFor(index, total, numbering);
        const postText = `${prefix}${chunk.body}`;
        return {
          index: index + 1,
          total,
          body: chunk.body,
          text: postText,
          charCount: Array.from(postText).length,
          hardSplit: chunk.hardSplit,
        };
      });
      const warnings = hardSplits
        ? [`${hardSplits} post${hardSplits === 1 ? "" : "s"} required a hard split inside a long token.`]
        : [];
      return { ok: true, posts, total, warnings };
    }
    total = result.chunks.length;
  }

  return { ok: false, error: "Numbering could not be stabilized for this draft." };
}