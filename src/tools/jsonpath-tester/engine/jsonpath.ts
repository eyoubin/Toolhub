/**
 * JSONPath evaluation on top of jsonpath-plus. Pure, on-device functions.
 *
 * jsonpath-plus is loaded lazily with a dynamic import and always called with
 * eval: "safe", which routes filter expressions through its AST-based safe
 * evaluator (no eval/Function on user expressions). The tool's own source
 * never evaluates expression text.
 */

export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MAX_MATCHES = 200;

export interface JsonPathMatch {
  path: string;
  value: unknown;
}

export interface EvaluateJsonPathOptions {
  maxBytes?: number;
  maxMatches?: number;
}

export type JsonPathEvaluation =
  | {
      status: "success";
      matches: JsonPathMatch[];
      totalMatches: number;
      shownMatches: number;
      truncated: boolean;
      warnings: string[];
    }
  | {
      status: "parse-error";
      message: string;
      line: number | null;
      column: number | null;
    }
  | { status: "invalid-expression"; message: string }
  | { status: "too-large"; byteLength: number; maxBytes: number }
  | { status: "empty-input" };

interface JsonPathModuleLike {
  JSONPath: (options: {
    path: string;
    json: unknown;
    resultType: "all";
    eval: "safe";
    wrap: boolean;
    flatten: boolean;
    ignoreEvalErrors: boolean;
  }) => unknown;
}

async function loadJsonPath(): Promise<JsonPathModuleLike> {
  const jsonpathModule = await import("jsonpath-plus");
  return jsonpathModule as unknown as JsonPathModuleLike;
}

export function inputByteLength(input: string): number {
  return new TextEncoder().encode(input).length;
}

export function positionFromOffset(input: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, input.length));
  let line = 1;
  let column = 1;
  for (let i = 0; i < clamped; i += 1) {
    if (input.charCodeAt(i) === 10) {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }
  return { line, column };
}

class JsonScanError {
  readonly offset: number;

  constructor(offset: number) {
    this.offset = offset;
  }
}

interface JsonScanState {
  index: number;
}

function scanJsonWhitespace(source: string, state: JsonScanState): void {
  while (state.index < source.length) {
    const ch = source[state.index];
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      state.index += 1;
    } else {
      break;
    }
  }
}

function scanJsonString(source: string, state: JsonScanState): void {
  state.index += 1;
  while (state.index < source.length) {
    const ch = source[state.index];
    if (ch === '"') {
      state.index += 1;
      return;
    }
    if (ch === "\\") {
      const escapeIndex = state.index;
      state.index += 1;
      if (state.index >= source.length) {
        throw new JsonScanError(state.index);
      }
      const escape = source[state.index];
      if (
        escape === '"' ||
        escape === "\\" ||
        escape === "/" ||
        escape === "b" ||
        escape === "f" ||
        escape === "n" ||
        escape === "r" ||
        escape === "t"
      ) {
        state.index += 1;
      } else if (escape === "u") {
        state.index += 1;
        for (let k = 0; k < 4; k += 1) {
          if (state.index >= source.length || !/[0-9a-fA-F]/.test(source[state.index])) {
            throw new JsonScanError(state.index);
          }
          state.index += 1;
        }
      } else {
        throw new JsonScanError(escapeIndex);
      }
      continue;
    }
    if (ch.charCodeAt(0) < 0x20) {
      throw new JsonScanError(state.index);
    }
    state.index += 1;
  }
  throw new JsonScanError(state.index);
}

function scanJsonNumber(source: string, state: JsonScanState): void {
  const match = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(source.slice(state.index));
  if (!match) {
    throw new JsonScanError(state.index);
  }
  state.index += match[0].length;
}

function scanJsonObject(source: string, state: JsonScanState): void {
  state.index += 1;
  scanJsonWhitespace(source, state);
  if (source[state.index] === "}") {
    state.index += 1;
    return;
  }
  while (true) {
    scanJsonWhitespace(source, state);
    if (source[state.index] !== '"') {
      throw new JsonScanError(state.index);
    }
    scanJsonString(source, state);
    scanJsonWhitespace(source, state);
    if (source[state.index] !== ":") {
      throw new JsonScanError(state.index);
    }
    state.index += 1;
    scanJsonValue(source, state);
    scanJsonWhitespace(source, state);
    const next = source[state.index];
    if (next === ",") {
      state.index += 1;
      scanJsonWhitespace(source, state);
      if (source[state.index] === "}") {
        throw new JsonScanError(state.index);
      }
      continue;
    }
    if (next === "}") {
      state.index += 1;
      return;
    }
    throw new JsonScanError(state.index);
  }
}

function scanJsonArray(source: string, state: JsonScanState): void {
  state.index += 1;
  scanJsonWhitespace(source, state);
  if (source[state.index] === "]") {
    state.index += 1;
    return;
  }
  while (true) {
    scanJsonValue(source, state);
    scanJsonWhitespace(source, state);
    const next = source[state.index];
    if (next === ",") {
      state.index += 1;
      scanJsonWhitespace(source, state);
      if (source[state.index] === "]") {
        throw new JsonScanError(state.index);
      }
      continue;
    }
    if (next === "]") {
      state.index += 1;
      return;
    }
    throw new JsonScanError(state.index);
  }
}

function scanJsonValue(source: string, state: JsonScanState): void {
  scanJsonWhitespace(source, state);
  if (state.index >= source.length) {
    throw new JsonScanError(state.index);
  }
  const ch = source[state.index];
  if (ch === "{") {
    scanJsonObject(source, state);
    return;
  }
  if (ch === "[") {
    scanJsonArray(source, state);
    return;
  }
  if (ch === '"') {
    scanJsonString(source, state);
    return;
  }
  if (ch === "-" || (ch >= "0" && ch <= "9")) {
    scanJsonNumber(source, state);
    return;
  }
  if (source.startsWith("true", state.index)) {
    state.index += 4;
    return;
  }
  if (source.startsWith("false", state.index)) {
    state.index += 5;
    return;
  }
  if (source.startsWith("null", state.index)) {
    state.index += 4;
    return;
  }
  throw new JsonScanError(state.index);
}

function findJsonErrorOffset(source: string): number | null {
  const state: JsonScanState = { index: 0 };
  try {
    scanJsonValue(source, state);
    scanJsonWhitespace(source, state);
    if (state.index < source.length) {
      throw new JsonScanError(state.index);
    }
    return null;
  } catch (caught) {
    if (caught instanceof JsonScanError) return caught.offset;
    return null;
  }
}

function deriveJsonError(
  input: string,
  error: unknown,
): { message: string; line: number | null; column: number | null } {
  const rawMessage = error instanceof Error && error.message ? error.message : "Invalid JSON.";
  const positionMatch = /position (\d+)/.exec(rawMessage);
  let offset: number | null = null;
  if (positionMatch) {
    const parsed = Number.parseInt(positionMatch[1], 10);
    if (Number.isFinite(parsed)) offset = parsed;
  }
  if (offset === null) {
    offset = findJsonErrorOffset(input);
  }
  let line: number | null = null;
  let column: number | null = null;
  if (offset !== null) {
    const position = positionFromOffset(input, offset);
    line = position.line;
    column = position.column;
  }
  const message = rawMessage
    .replace(/^JSON\.parse: /, "")
    .replace(/ in JSON at position \d+(?: \(line \d+ column \d+\))?/, "")
    .replace(/ at position \d+(?: \(line \d+ column \d+\))?/, "")
    .replace(/, "[\s\S]*" is not valid JSON$/, "")
    .replace(/ is not valid JSON$/, "")
    .trim();
  return { message: message || rawMessage, line, column };
}

export function validateJsonPathExpression(rawExpression: string): { ok: true } | { ok: false; message: string } {
  const expression = rawExpression.trim();
  if (expression === "") {
    return { ok: false, message: "Enter a JSONPath expression." };
  }
  if (!expression.startsWith("$")) {
    return { ok: false, message: "JSONPath expressions must start with '$'." };
  }

  let brackets = 0;
  let parens = 0;
  let quote: string | null = null;
  for (let i = 0; i < expression.length; i += 1) {
    const ch = expression[i];
    if (quote !== null) {
      if (ch === "\\") {
        i += 1;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "[") {
      brackets += 1;
      continue;
    }
    if (ch === "]") {
      if (brackets === 0) {
        return { ok: false, message: "Unexpected ']' at character " + (i + 1) + "." };
      }
      if (brackets === 1 && parens > 0) {
        return { ok: false, message: "Unclosed '(' in JSONPath expression." };
      }
      brackets -= 1;
      continue;
    }
    if (ch === "(") {
      parens += 1;
      continue;
    }
    if (ch === ")") {
      if (parens === 0) {
        return { ok: false, message: "Unexpected ')' at character " + (i + 1) + "." };
      }
      parens -= 1;
      continue;
    }
  }
  if (quote !== null) {
    return { ok: false, message: "Unterminated string in JSONPath expression." };
  }
  if (brackets > 0) {
    return { ok: false, message: "Unclosed '[' in JSONPath expression." };
  }
  if (parens > 0) {
    return { ok: false, message: "Unclosed '(' in JSONPath expression." };
  }
  if (expression.endsWith(".") && !expression.endsWith("..")) {
    return { ok: false, message: "JSONPath expression cannot end with '.'." };
  }
  return { ok: true };
}

function formatExpressionError(error: unknown): string {
  const raw = error instanceof Error && error.message ? error.message : "Invalid JSONPath expression.";
  const cleaned = raw.replace(/^jsonPath:\s*/i, "").trim();
  return cleaned || "Invalid JSONPath expression.";
}

function extractMatches(raw: unknown): JsonPathMatch[] {
  if (!Array.isArray(raw)) return [];
  const matches: JsonPathMatch[] = [];
  for (const item of raw) {
    if (item === null || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const path = typeof record.path === "string" ? record.path : "";
    matches.push({ path, value: record.value });
  }
  return matches;
}

export async function evaluateJsonPath(
  jsonText: string,
  pathText: string,
  options: EvaluateJsonPathOptions = {},
): Promise<JsonPathEvaluation> {
  const maxBytes = options.maxBytes ?? MAX_INPUT_BYTES;
  const maxMatches = Math.max(0, options.maxMatches ?? MAX_MATCHES);

  const byteLength = inputByteLength(jsonText);
  if (byteLength > maxBytes) {
    return { status: "too-large", byteLength, maxBytes };
  }
  if (jsonText.trim() === "") {
    return { status: "empty-input" };
  }

  const expression = pathText.trim();
  if (expression === "") {
    return { status: "invalid-expression", message: "Enter a JSONPath expression." };
  }
  const syntax = validateJsonPathExpression(expression);
  if (!syntax.ok) {
    return { status: "invalid-expression", message: syntax.message };
  }

  let data: unknown;
  try {
    data = JSON.parse(jsonText) as unknown;
  } catch (caught) {
    const derived = deriveJsonError(jsonText, caught);
    return {
      status: "parse-error",
      message: derived.message,
      line: derived.line,
      column: derived.column,
    };
  }

  let jsonPath: JsonPathModuleLike;
  try {
    jsonPath = await loadJsonPath();
  } catch {
    return {
      status: "invalid-expression",
      message: "Could not load the JSONPath evaluator.",
    };
  }

  let rawMatches: unknown;
  try {
    rawMatches = jsonPath.JSONPath({
      path: expression,
      json: data,
      resultType: "all",
      eval: "safe",
      wrap: true,
      flatten: false,
      ignoreEvalErrors: false,
    });
  } catch (caught) {
    return { status: "invalid-expression", message: formatExpressionError(caught) };
  }

  const allMatches = extractMatches(rawMatches);
  const totalMatches = allMatches.length;
  const shownMatches = Math.min(totalMatches, maxMatches);
  const matches = allMatches.slice(0, shownMatches);
  const truncated = totalMatches > shownMatches;
  const warnings: string[] = [];
  if (truncated) {
    warnings.push("Showing first " + maxMatches + " of " + totalMatches + " matches.");
  }

  return {
    status: "success",
    matches,
    totalMatches,
    shownMatches,
    truncated,
    warnings,
  };
}