/**
 * Structural JSON diff engine. Pure, deterministic, dependency-free.
 * Objects are compared key-order-insensitively, arrays by index, and
 * primitives with JSON semantics (-0 equals 0). No browser globals are
 * touched beyond TextEncoder for byte counting.
 */

export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MAX_CHANGES = 5000;
export const MAX_DEPTH = 200;

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

export type DiffChangeKind = "added" | "removed" | "changed" | "type-changed";

export interface DiffChange {
  /** JSONPath-style path from the document root ($). */
  path: string;
  kind: DiffChangeKind;
  before: JsonValue | undefined;
  after: JsonValue | undefined;
}

export interface DiffCounts {
  added: number;
  removed: number;
  changed: number;
  typeChanged: number;
}

export interface DiffOptions {
  maxBytes?: number;
  maxChanges?: number;
  maxDepth?: number;
}

export type DiffSide = "left" | "right";

export type ParsedJsonSide =
  | { ok: true; value: JsonValue }
  | { ok: false; message: string; line: number; column: number };

export type JsonDiffResult =
  | {
      status: "success";
      changes: DiffChange[];
      counts: DiffCounts;
      equal: boolean;
      truncated: boolean;
      warnings: string[];
    }
  | {
      status: "parse-error";
      side: DiffSide;
      message: string;
      line: number;
      column: number;
    }
  | {
      status: "too-large";
      side: DiffSide;
      byteLength: number;
      maxBytes: number;
    }
  | { status: "empty-input"; side: DiffSide };

export function inputByteLength(input: string): number {
  return new TextEncoder().encode(input).length;
}

export function positionFromOffset(
  input: string,
  offset: number,
): { line: number; column: number } {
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
          if (
            state.index >= source.length ||
            !/[0-9a-fA-F]/.test(source[state.index])
          ) {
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
  const match = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(
    source.slice(state.index),
  );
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
): { message: string; line: number; column: number } {
  const rawMessage =
    error instanceof Error && error.message ? error.message : "Invalid JSON.";
  const positionMatch = /at position (\d+)/.exec(rawMessage);
  let offset: number | null = null;
  if (positionMatch) {
    const parsed = Number.parseInt(positionMatch[1] ?? "", 10);
    if (Number.isFinite(parsed)) offset = parsed;
  }
  if (offset === null) {
    offset = findJsonErrorOffset(input);
  }
  if (offset === null) {
    offset = 0;
  }
  const position = positionFromOffset(input, offset);
  const message = rawMessage
    .replace(/^JSON\.parse: /, "")
    .replace(/ in JSON at position \d+(?: \(line \d+ column \d+\))?/, "")
    .replace(/ at position \d+(?: \(line \d+ column \d+\))?/, "")
    .replace(/, "[\s\S]*$/, "")
    .replace(/ is not valid JSON$/, "")
    .trim();
  return {
    message: message || rawMessage,
    line: position.line,
    column: position.column,
  };
}

export function parseJsonSide(text: string): ParsedJsonSide {
  try {
    return { ok: true, value: JSON.parse(text) as JsonValue };
  } catch (caught) {
    const derived = deriveJsonError(text, caught);
    return {
      ok: false,
      message: derived.message,
      line: derived.line,
      column: derived.column,
    };
  }
}

type JsonType = "null" | "boolean" | "number" | "string" | "array" | "object";

function jsonType(value: JsonValue): JsonType {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  const kind = typeof value;
  if (kind === "boolean") return "boolean";
  if (kind === "number") return "number";
  if (kind === "string") return "string";
  return "object";
}

const IDENTIFIER_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;

function appendKey(path: string, key: string): string {
  if (IDENTIFIER_KEY.test(key)) return path + "." + key;
  return path + "[" + JSON.stringify(key) + "]";
}

function deepEqual(left: JsonValue, right: JsonValue): boolean {
  const stack: Array<[JsonValue, JsonValue]> = [[left, right]];
  while (stack.length > 0) {
    const pair = stack.pop();
    if (!pair) break;
    const leftValue = pair[0];
    const rightValue = pair[1];
    const type = jsonType(leftValue);
    if (type !== jsonType(rightValue)) return false;
    if (type === "null") continue;
    if (type === "boolean" || type === "number" || type === "string") {
      if (leftValue !== rightValue) return false;
      continue;
    }
    if (Array.isArray(leftValue) && Array.isArray(rightValue)) {
      if (leftValue.length !== rightValue.length) return false;
      for (let i = 0; i < leftValue.length; i += 1) {
        stack.push([leftValue[i] as JsonValue, rightValue[i] as JsonValue]);
      }
      continue;
    }
    const leftObject = leftValue as { [key: string]: JsonValue };
    const rightObject = rightValue as { [key: string]: JsonValue };
    const leftKeys = Object.keys(leftObject);
    if (leftKeys.length !== Object.keys(rightObject).length) return false;
    for (const key of leftKeys) {
      if (!Object.prototype.hasOwnProperty.call(rightObject, key)) return false;
      stack.push([
        leftObject[key] as JsonValue,
        rightObject[key] as JsonValue,
      ]);
    }
  }
  return true;
}

interface DiffState {
  changes: DiffChange[];
  counts: DiffCounts;
  truncated: boolean;
  stopped: boolean;
  warnings: string[];
  maxChanges: number;
  maxDepth: number;
  depthWarningAdded: boolean;
}

function formatCount(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function truncationWarning(limit: number): string {
  return (
    "Diff output was truncated at " +
    formatCount(limit) +
    " change" +
    (limit === 1 ? "" : "s") +
    "."
  );
}

function recordChange(state: DiffState, change: DiffChange): void {
  if (state.stopped) return;
  if (state.changes.length >= state.maxChanges) {
    state.truncated = true;
    state.stopped = true;
    state.warnings.push(truncationWarning(state.maxChanges));
    return;
  }
  state.changes.push(change);
  if (change.kind === "added") state.counts.added += 1;
  else if (change.kind === "removed") state.counts.removed += 1;
  else if (change.kind === "changed") state.counts.changed += 1;
  else state.counts.typeChanged += 1;
}

function compareValues(
  left: JsonValue,
  right: JsonValue,
  path: string,
  depth: number,
  state: DiffState,
): void {
  if (state.stopped) return;
  const leftType = jsonType(left);
  const rightType = jsonType(right);
  if (leftType !== rightType) {
    recordChange(state, {
      path,
      kind: "type-changed",
      before: left,
      after: right,
    });
    return;
  }
  if (leftType === "null") return;
  if (
    leftType === "boolean" ||
    leftType === "number" ||
    leftType === "string"
  ) {
    if (left !== right) {
      recordChange(state, {
        path,
        kind: "changed",
        before: left,
        after: right,
      });
    }
    return;
  }
  if (depth >= state.maxDepth) {
    if (!state.depthWarningAdded) {
      state.depthWarningAdded = true;
      state.warnings.push(
        "Comparison stopped at the nesting depth limit of " +
          state.maxDepth +
          "; deeper differences are reported as a single change per subtree.",
      );
    }
    if (!deepEqual(left, right)) {
      recordChange(state, {
        path,
        kind: "changed",
        before: left,
        after: right,
      });
    }
    return;
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    const shared = Math.min(left.length, right.length);
    for (let i = 0; i < shared; i += 1) {
      compareValues(
        left[i] as JsonValue,
        right[i] as JsonValue,
        path + "[" + i + "]",
        depth + 1,
        state,
      );
      if (state.stopped) return;
    }
    for (let i = shared; i < left.length; i += 1) {
      recordChange(state, {
        path: path + "[" + i + "]",
        kind: "removed",
        before: left[i],
        after: undefined,
      });
      if (state.stopped) return;
    }
    for (let i = shared; i < right.length; i += 1) {
      recordChange(state, {
        path: path + "[" + i + "]",
        kind: "added",
        before: undefined,
        after: right[i],
      });
      if (state.stopped) return;
    }
    return;
  }
  const leftObject = left as { [key: string]: JsonValue };
  const rightObject = right as { [key: string]: JsonValue };
  for (const key of Object.keys(leftObject)) {
    if (state.stopped) return;
    const childPath = appendKey(path, key);
    if (!Object.prototype.hasOwnProperty.call(rightObject, key)) {
      recordChange(state, {
        path: childPath,
        kind: "removed",
        before: leftObject[key],
        after: undefined,
      });
    } else {
      compareValues(
        leftObject[key] as JsonValue,
        rightObject[key] as JsonValue,
        childPath,
        depth + 1,
        state,
      );
    }
  }
  for (const key of Object.keys(rightObject)) {
    if (state.stopped) return;
    if (!Object.prototype.hasOwnProperty.call(leftObject, key)) {
      recordChange(state, {
        path: appendKey(path, key),
        kind: "added",
        before: undefined,
        after: rightObject[key],
      });
    }
  }
}

function normalizeLimit(
  value: number | undefined,
  fallback: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.floor(value));
}

function loadSide(
  text: string,
  side: DiffSide,
  maxBytes: number,
): { ok: true; value: JsonValue } | { ok: false; result: JsonDiffResult } {
  const byteLength = inputByteLength(text);
  if (byteLength > maxBytes) {
    return {
      ok: false,
      result: { status: "too-large", side, byteLength, maxBytes },
    };
  }
  if (text.trim() === "") {
    return { ok: false, result: { status: "empty-input", side } };
  }
  const parsed = parseJsonSide(text);
  if (!parsed.ok) {
    return {
      ok: false,
      result: {
        status: "parse-error",
        side,
        message: parsed.message,
        line: parsed.line,
        column: parsed.column,
      },
    };
  }
  return { ok: true, value: parsed.value };
}

export function diffJson(
  leftText: string,
  rightText: string,
  options: DiffOptions = {},
): JsonDiffResult {
  const maxBytes = normalizeLimit(options.maxBytes, MAX_INPUT_BYTES);
  const maxChanges = normalizeLimit(options.maxChanges, MAX_CHANGES);
  const maxDepth = normalizeLimit(options.maxDepth, MAX_DEPTH);

  const left = loadSide(leftText, "left", maxBytes);
  if (!left.ok) return left.result;
  const right = loadSide(rightText, "right", maxBytes);
  if (!right.ok) return right.result;

  const state: DiffState = {
    changes: [],
    counts: { added: 0, removed: 0, changed: 0, typeChanged: 0 },
    truncated: false,
    stopped: false,
    warnings: [],
    maxChanges,
    maxDepth,
    depthWarningAdded: false,
  };
  compareValues(left.value, right.value, "$", 0, state);
  return {
    status: "success",
    changes: state.changes,
    counts: state.counts,
    equal: state.changes.length === 0 && !state.truncated,
    truncated: state.truncated,
    warnings: state.warnings,
  };
}

export function stringifyJsonValue(value: JsonValue): string {
  const serialized = JSON.stringify(value, (_key, item: unknown) => {
    if (typeof item === "number" && !Number.isFinite(item)) {
      return String(item);
    }
    return item;
  });
  return typeof serialized === "string" ? serialized : "null";
}

export function formatChangeValue(value: JsonValue | undefined): string {
  if (value === undefined) return "(missing)";
  return stringifyJsonValue(value);
}