export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MAX_ALIAS_COUNT = 100;

export type Direction = "yaml-to-json" | "json-to-yaml";

export interface ConvertOptions {
  documentIndex?: number;
  maxBytes?: number;
  maxAliasCount?: number;
}

export interface YamlToJsonOptions {
  documentIndex?: number;
  maxBytes?: number;
  maxAliasCount?: number;
}

export interface JsonToYamlOptions {
  maxBytes?: number;
}

export interface ByteRange {
  start: number;
  end: number;
}

export interface SourcePosition {
  line: number;
  column: number;
}

export type ConvertResult =
  | {
      status: "success";
      direction: Direction;
      output: string;
      documentCount: number;
      documentIndex: number | null;
      warnings: string[];
    }
  | { status: "multiple-documents"; documentCount: number }
  | { status: "too-large"; byteLength: number; maxBytes: number }
  | { status: "empty-input" }
  | {
      status: "parse-error";
      direction: Direction;
      message: string;
      line: number | null;
      column: number | null;
      range: ByteRange | null;
    }
  | {
      status: "alias-limit";
      direction: "yaml-to-json";
      maxAliasCount: number;
      documentIndex: number | null;
    };

interface YamlErrorLike {
  message: string;
  pos?: readonly [number, number] | readonly number[] | null;
  linePos?: readonly [{ line: number; col: number }] | readonly { line: number; col: number }[] | null;
}

interface YamlDocumentLike {
  errors?: readonly YamlErrorLike[];
  toJS(options?: { maxAliasCount?: number }): unknown;
}

interface YamlModuleLike {
  parseAllDocuments(
    source: string,
    options?: {
      version?: string;
      schema?: string;
      prettyErrors?: boolean;
    },
  ): YamlDocumentLike[];
  stringify(
    value: unknown,
    options?: { lineWidth?: number; indent?: number },
  ): string;
}

async function loadYaml(): Promise<YamlModuleLike> {
  const yamlModule = await import("yaml");
  return yamlModule as unknown as YamlModuleLike;
}

export function inputByteLength(input: string): number {
  return new TextEncoder().encode(input).length;
}

export function positionFromOffset(input: string, offset: number): SourcePosition {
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

interface SelectedYamlError {
  error: YamlErrorLike;
  offset: number | null;
}

function selectYamlError(docs: readonly YamlDocumentLike[]): SelectedYamlError | null {
  let best: SelectedYamlError | null = null;
  for (const doc of docs) {
    for (const error of doc.errors ?? []) {
      const rawPos = error.pos;
      const offset =
        rawPos && typeof rawPos[0] === "number" ? rawPos[0] : null;
      if (best === null) {
        best = { error, offset };
        continue;
      }
      if (offset !== null && best.offset !== null) {
        if (offset < best.offset) best = { error, offset };
      } else if (offset !== null && best.offset === null) {
        best = { error, offset };
      }
    }
  }
  return best;
}

function yamlErrorLocation(
  input: string,
  error: YamlErrorLike,
): { line: number | null; column: number | null; range: ByteRange | null } {
  const rawPos = error.pos;
  if (rawPos && typeof rawPos[0] === "number") {
    const start = rawPos[0];
    const end = typeof rawPos[1] === "number" ? rawPos[1] : start;
    const position = positionFromOffset(input, start);
    return {
      line: position.line,
      column: position.column,
      range: { start, end },
    };
  }
  const linePos = error.linePos;
  if (linePos && linePos[0]) {
    return { line: linePos[0].line, column: linePos[0].col, range: null };
  }
  return { line: null, column: null, range: null };
}

class CircularAliasError extends Error {
  constructor() {
    super("YAML aliases create a circular reference that JSON cannot represent.");
    this.name = "CircularAliasError";
  }
}

function sanitizeForJson(
  value: unknown,
  state: { nonFinite: number },
  ancestors: WeakSet<object>,
): unknown {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      state.nonFinite += 1;
      return null;
    }
    return value;
  }
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (typeof value !== "object") {
    return null;
  }
  const object = value;
  if (ancestors.has(object)) {
    throw new CircularAliasError();
  }
  ancestors.add(object);
  try {
    if (Array.isArray(object)) {
      const items: unknown[] = [];
      for (const item of object) {
        items.push(sanitizeForJson(item, state, ancestors));
      }
      return items;
    }
    const output: Record<string, unknown> = {};
    for (const key of Object.keys(object)) {
      output[key] = sanitizeForJson(
        (object as Record<string, unknown>)[key],
        state,
        ancestors,
      );
    }
    return output;
  } finally {
    ancestors.delete(object);
  }
}

function countNonFiniteNumbers(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? 0 : 1;
  }
  if (value === null || typeof value !== "object") {
    return 0;
  }
  if (Array.isArray(value)) {
    let count = 0;
    for (const item of value) {
      count += countNonFiniteNumbers(item);
    }
    return count;
  }
  let count = 0;
  for (const key of Object.keys(value)) {
    count += countNonFiniteNumbers((value as Record<string, unknown>)[key]);
  }
  return count;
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
): { message: string; line: number | null; column: number | null; range: ByteRange | null } {
  const rawMessage =
    error instanceof Error && error.message ? error.message : "Invalid JSON.";
  const positionMatch = /at position (\d+)/.exec(rawMessage);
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
  let range: ByteRange | null = null;
  if (offset !== null) {
    const position = positionFromOffset(input, offset);
    line = position.line;
    column = position.column;
    range = { start: offset, end: offset };
  }
  const message = rawMessage
    .replace(/ in JSON at position \d+(?: \(line \d+ column \d+\))?/, "")
    .replace(/ at position \d+(?: \(line \d+ column \d+\))?/, "")
    .trim();
  return { message: message || rawMessage, line, column, range };
}

export async function convertYamlToJson(
  input: string,
  options: YamlToJsonOptions = {},
): Promise<ConvertResult> {
  const maxBytes = options.maxBytes ?? MAX_INPUT_BYTES;
  const maxAliasCount = options.maxAliasCount ?? MAX_ALIAS_COUNT;
  const byteLength = inputByteLength(input);
  if (byteLength > maxBytes) {
    return { status: "too-large", byteLength, maxBytes };
  }
  if (input.trim() === "") {
    return { status: "empty-input" };
  }

  let yaml: YamlModuleLike;
  try {
    yaml = await loadYaml();
  } catch {
    return {
      status: "parse-error",
      direction: "yaml-to-json",
      message: "Could not load the YAML parser.",
      line: null,
      column: null,
      range: null,
    };
  }

  let docs: YamlDocumentLike[];
  try {
    docs = yaml.parseAllDocuments(input, {
      version: "1.2",
      schema: "core",
      prettyErrors: false,
    });
  } catch (caught) {
    const message =
      caught instanceof Error && caught.message
        ? caught.message
        : "Could not parse YAML.";
    return {
      status: "parse-error",
      direction: "yaml-to-json",
      message,
      line: null,
      column: null,
      range: null,
    };
  }

  if (!docs || docs.length === 0) {
    return { status: "empty-input" };
  }

  const firstError = selectYamlError(docs);
  if (firstError) {
    const location = yamlErrorLocation(input, firstError.error);
    return {
      status: "parse-error",
      direction: "yaml-to-json",
      message: firstError.error.message,
      line: location.line,
      column: location.column,
      range: location.range,
    };
  }

  const documentCount = docs.length;
  const requestedIndex = options.documentIndex;
  if (requestedIndex !== undefined) {
    if (
      !Number.isInteger(requestedIndex) ||
      requestedIndex < 0 ||
      requestedIndex >= documentCount
    ) {
      return {
        status: "parse-error",
        direction: "yaml-to-json",
        message:
          "Document index " +
          String(requestedIndex) +
          " is out of range; the input contains " +
          documentCount +
          " document" +
          (documentCount === 1 ? "" : "s") +
          ".",
        line: null,
        column: null,
        range: null,
      };
    }
  }

  if (documentCount > 1 && requestedIndex === undefined) {
    return { status: "multiple-documents", documentCount };
  }

  const documentIndex = requestedIndex ?? 0;
  const selected = docs[documentIndex];
  let raw: unknown;
  try {
    raw = selected.toJS({ maxAliasCount });
  } catch (caught) {
    const message =
      caught instanceof Error && caught.message
        ? caught.message
        : "Could not expand YAML aliases.";
    if (/alias/i.test(message)) {
      return {
        status: "alias-limit",
        direction: "yaml-to-json",
        maxAliasCount,
        documentIndex,
      };
    }
    return {
      status: "parse-error",
      direction: "yaml-to-json",
      message,
      line: null,
      column: null,
      range: null,
    };
  }

  let value: unknown;
  const sanitizeState = { nonFinite: 0 };
  try {
    value = sanitizeForJson(raw, sanitizeState, new WeakSet<object>());
  } catch (caught) {
    if (caught instanceof CircularAliasError) {
      return {
        status: "parse-error",
        direction: "yaml-to-json",
        message: caught.message,
        line: null,
        column: null,
        range: null,
      };
    }
    throw caught;
  }

  let output: string;
  try {
    output = JSON.stringify(value, null, 2);
  } catch (caught) {
    const message =
      caught instanceof Error && caught.message
        ? caught.message
        : "Could not serialize the YAML document as JSON.";
    return {
      status: "parse-error",
      direction: "yaml-to-json",
      message,
      line: null,
      column: null,
      range: null,
    };
  }
  if (typeof output !== "string") output = "null";

  const warnings: string[] = [];
  if (documentCount > 1) {
    warnings.push(
      "YAML contains " +
        documentCount +
        " documents; converted document " +
        (documentIndex + 1) +
        " of " +
        documentCount +
        ".",
    );
  }
  if (sanitizeState.nonFinite > 0) {
    const count = sanitizeState.nonFinite;
    warnings.push(
      count +
        " non-finite number" +
        (count === 1 ? "" : "s") +
        " (.inf, -.inf, or .nan) converted to null because JSON does not support Infinity or NaN.",
    );
  }

  return {
    status: "success",
    direction: "yaml-to-json",
    output,
    documentCount,
    documentIndex,
    warnings,
  };
}

export async function convertJsonToYaml(
  input: string,
  options: JsonToYamlOptions = {},
): Promise<ConvertResult> {
  const maxBytes = options.maxBytes ?? MAX_INPUT_BYTES;
  const byteLength = inputByteLength(input);
  if (byteLength > maxBytes) {
    return { status: "too-large", byteLength, maxBytes };
  }
  if (input.trim() === "") {
    return { status: "empty-input" };
  }

  let value: unknown;
  try {
    value = JSON.parse(input) as unknown;
  } catch (caught) {
    const derived = deriveJsonError(input, caught);
    return {
      status: "parse-error",
      direction: "json-to-yaml",
      message: derived.message,
      line: derived.line,
      column: derived.column,
      range: derived.range,
    };
  }

  const nonFiniteNumbers = countNonFiniteNumbers(value);

  let yaml: YamlModuleLike;
  try {
    yaml = await loadYaml();
  } catch {
    return {
      status: "parse-error",
      direction: "json-to-yaml",
      message: "Could not load the YAML serializer.",
      line: null,
      column: null,
      range: null,
    };
  }

  let output: string;
  try {
    output = yaml.stringify(value, { lineWidth: 0, indent: 2 });
  } catch (caught) {
    const message =
      caught instanceof Error && caught.message
        ? caught.message
        : "Could not serialize the JSON value as YAML.";
    return {
      status: "parse-error",
      direction: "json-to-yaml",
      message,
      line: null,
      column: null,
      range: null,
    };
  }

  return {
    status: "success",
    direction: "json-to-yaml",
    output,
    documentCount: 1,
    documentIndex: null,
    warnings:
      nonFiniteNumbers > 0
        ? [
            "One or more JSON numbers are outside the finite range and were written as .inf or -.inf YAML literals.",
          ]
        : [],
  };
}

export async function convert(
  input: string,
  direction: Direction,
  options: ConvertOptions = {},
): Promise<ConvertResult> {
  if (direction === "yaml-to-json") {
    return convertYamlToJson(input, options);
  }
  return convertJsonToYaml(input, { maxBytes: options.maxBytes });
}
