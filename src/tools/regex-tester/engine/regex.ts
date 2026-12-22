/**
 * Regex matching, replacement and highlighting on top of the built-in
 * RegExp. Pure functions; the UI only renders what these return.
 *
 * Matching runs synchronously in the browser, so a catastrophic pattern can
 * stall the tab. The UI caps the input size, but it cannot cap backtracking.
 */

export const FLAG_CHARS = ["g", "i", "m", "s", "u"] as const;

export type FlagChar = (typeof FLAG_CHARS)[number];

export const MAX_MATCHES = 500;

export interface MatchInfo {
  index: number;
  text: string;
  groups: (string | undefined)[];
  named: Record<string, string | undefined>;
}

export type FindResult =
  | { ok: true; matches: MatchInfo[]; count: number; truncated: boolean }
  | { ok: false; message: string };

export interface Segment {
  text: string;
  hit: boolean;
}

/** Compile with exactly the flags given. Without "g" the regex is not global. */
export function compile(pattern: string, flags: string): { ok: true; regex: RegExp } | { ok: false; message: string } {
  const seen = new Set<string>();
  for (const flag of flags) {
    if (!(FLAG_CHARS as readonly string[]).includes(flag) || seen.has(flag)) {
      return { ok: false, message: "Unknown or repeated flag. Use any of g, i, m, s, u once each." };
    }
    seen.add(flag);
  }
  try {
    return { ok: true, regex: new RegExp(pattern, flags) };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Invalid pattern." };
  }
}

export function findMatches(pattern: string, flags: string, text: string): FindResult {
  if (pattern === "") return { ok: true, matches: [], count: 0, truncated: false };
  const compiled = compile(pattern, flags);
  if (!compiled.ok) return compiled;
  // matchAll needs a global regex, so add "g" here even when the user did not.
  const { source } = compiled.regex;
  const global = new RegExp(source, compiled.regex.flags.includes("g") ? compiled.regex.flags : `${compiled.regex.flags}g`);

  const matches: MatchInfo[] = [];
  let count = 0;
  for (const match of text.matchAll(global)) {
    count += 1;
    if (matches.length < MAX_MATCHES) {
      matches.push({
        index: match.index ?? 0,
        text: match[0],
        groups: match.slice(1),
        named: { ...(match.groups ?? {}) },
      });
    }
  }
  return { ok: true, matches, count, truncated: count > MAX_MATCHES };
}

/** Replace using JS replacement syntax ($1, $<name>, $&). Honours the g flag. */
export function replaceText(
  pattern: string,
  flags: string,
  text: string,
  replacement: string,
): { ok: true; output: string } | { ok: false; message: string } {
  if (pattern === "") return { ok: true, output: text };
  const compiled = compile(pattern, flags);
  if (!compiled.ok) return compiled;
  return { ok: true, output: text.replace(compiled.regex, replacement) };
}

/** Split text into alternating plain and matched runs for highlighting. */
export function highlightSegments(text: string, matches: MatchInfo[]): Segment[] {
  const segments: Segment[] = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.text.length === 0 || match.index < cursor) continue;
    if (match.index > cursor) segments.push({ text: text.slice(cursor, match.index), hit: false });
    segments.push({ text: match.text, hit: true });
    cursor = match.index + match.text.length;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), hit: false });
  return segments;
}
