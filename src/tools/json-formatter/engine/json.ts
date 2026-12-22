/**
 * JSON parsing, formatting and a small path query. Pure functions, no
 * dependencies. Errors carry a line and column so the UI can point at them.
 */

export type ParseResult =
  | { ok: true; value: unknown }
  | { ok: false; message: string; line: number; column: number };

/** Map a character offset to a 1-based line and column. */
export function offsetToLineColumn(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, Math.max(0, Math.min(offset, text.length)));
  const lines = before.split("\n");
  return { line: lines.length, column: (lines[lines.length - 1] ?? "").length + 1 };
}

export function parseJson(text: string): ParseResult {
  if (text.trim() === "") {
    return { ok: false, message: "Paste some JSON to get started.", line: 1, column: 1 };
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    // Older V8 reports "... at position 12"; newer engines drop the position and
    // echo the whole source, so fall back to the first occurrence of the bad token.
    const positioned = /position (\d+)/.exec(raw);
    const token = /Unexpected token '(.)'/.exec(raw)?.[1];
    let offset = 0;
    if (positioned) offset = Number(positioned[1]);
    else if (token) offset = Math.max(0, text.indexOf(token));
    else if (/end of JSON input/.test(raw)) offset = text.length;
    const { line, column } = offsetToLineColumn(text, offset);
    const message = raw
      .replace(/^JSON\.parse: /, "")
      .replace(/ in JSON at position \d+.*$/, "")
      .replace(/, "[\s\S]*$/, "")
      .replace(/ is not valid JSON$/, "");
    return { ok: false, message, line, column };
  }
}

/** Return a deep copy with object keys sorted alphabetically (arrays keep their order). */
export function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value !== null && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = sortKeysDeep((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

export function formatJson(value: unknown, options: { indent: 2 | 4 | "tab"; sortKeys: boolean }): string {
  const data = options.sortKeys ? sortKeysDeep(value) : value;
  return JSON.stringify(data, null, options.indent === "tab" ? "\t" : options.indent);
}

export function minifyJson(value: unknown, options: { sortKeys: boolean }): string {
  return JSON.stringify(options.sortKeys ? sortKeysDeep(value) : value);
}

type Segment = string | number | "*";

/**
 * Parse a path like $.store.books[0]["first name"][*].
 * Returns null when the syntax is not supported.
 */
export function parsePath(path: string): Segment[] | null {
  const input = path.trim();
  if (!input.startsWith("$")) return null;
  const segments: Segment[] = [];
  let i = 1;
  while (i < input.length) {
    const ch = input[i];
    if (ch === ".") {
      i += 1;
      let end = i;
      while (end < input.length && input[end] !== "." && input[end] !== "[") end += 1;
      const name = input.slice(i, end);
      if (name === "") return null;
      segments.push(name === "*" ? "*" : name);
      i = end;
    } else if (ch === "[") {
      const close = input.indexOf("]", i);
      if (close === -1) return null;
      const inner = input.slice(i + 1, close).trim();
      if (inner === "*") segments.push("*");
      else if (/^\d+$/.test(inner)) segments.push(Number(inner));
      else if (/^(["']).*\1$/.test(inner) && inner.length >= 2) segments.push(inner.slice(1, -1));
      else return null;
      i = close + 1;
    } else {
      return null;
    }
  }
  return segments;
}

const MAX_MATCHES = 1000;

/** Run a parsed path against a value. Returns every matching node, capped. */
export function queryPath(value: unknown, path: string): unknown[] | null {
  const segments = parsePath(path);
  if (!segments) return null;
  let nodes: unknown[] = [value];
  for (const segment of segments) {
    const next: unknown[] = [];
    for (const node of nodes) {
      if (node === null || typeof node !== "object") continue;
      if (segment === "*") {
        next.push(...(Array.isArray(node) ? node : Object.values(node)));
      } else if (typeof segment === "number") {
        if (Array.isArray(node) && segment < node.length) next.push(node[segment]);
      } else if (!Array.isArray(node) && Object.prototype.hasOwnProperty.call(node, segment)) {
        next.push((node as Record<string, unknown>)[segment]);
      }
      if (next.length > MAX_MATCHES) break;
    }
    nodes = next.slice(0, MAX_MATCHES);
  }
  return nodes;
}
