import {
  DIALECTS,
  MAX_INPUT_BYTES,
  type Dialect,
  type FormatOptions,
  type FormatResult,
  type Indent,
  type KeywordCase,
} from "./types";

export { DIALECTS };

type FormatFn = (query: string, cfg?: Record<string, unknown>) => string;

interface FormatterModule {
  format?: FormatFn;
  default?: { format?: FormatFn } | FormatFn;
}

const DIALECT_IDS = new Set<string>(DIALECTS.map((entry) => entry.id));
const KEYWORD_CASES = new Set<string>(["upper", "lower", "preserve"]);
const INDENTS = new Set<string>(["2", "4", "tab"]);

function isDialect(value: unknown): value is Dialect {
  return typeof value === "string" && DIALECT_IDS.has(value);
}

function isKeywordCase(value: unknown): value is KeywordCase {
  return typeof value === "string" && KEYWORD_CASES.has(value);
}

function isIndent(value: unknown): value is Indent {
  return typeof value === "string" && INDENTS.has(value);
}

function resolveFormatFn(mod: FormatterModule): FormatFn | null {
  if (typeof mod.format === "function") return mod.format;
  if (typeof mod.default === "function") return mod.default;
  if (mod.default && typeof mod.default.format === "function") return mod.default.format;
  return null;
}

export async function formatSql(
  input: string,
  options: FormatOptions = {},
): Promise<FormatResult> {
  if (input.trim() === "") {
    return { status: "empty-input" };
  }

  const byteLength = new TextEncoder().encode(input).byteLength;
  const maxBytes = options.maxBytes ?? MAX_INPUT_BYTES;
  if (byteLength > maxBytes) {
    return { status: "too-large", byteLength, maxBytes };
  }

  const dialect = options.dialect ?? "sql";
  if (!isDialect(dialect)) {
    return {
      status: "invalid-option",
      message:
        'Unsupported dialect "' +
        String(dialect) +
        '". Choose one of: ' +
        DIALECTS.map((entry) => entry.id).join(", ") +
        ".",
    };
  }

  const keywordCase = options.keywordCase ?? "upper";
  if (!isKeywordCase(keywordCase)) {
    return {
      status: "invalid-option",
      message:
        'Unsupported keyword case "' +
        String(keywordCase) +
        '". Use "upper", "lower", or "preserve".',
    };
  }

  const indent = options.indent ?? "2";
  if (!isIndent(indent)) {
    return {
      status: "invalid-option",
      message: 'Unsupported indent "' + String(indent) + '". Use "2", "4", or "tab".',
    };
  }

  const linesBetweenQueries = options.linesBetweenQueries ?? 1;
  if (linesBetweenQueries !== 1 && linesBetweenQueries !== 2) {
    return {
      status: "invalid-option",
      message: "linesBetweenQueries must be 1 or 2.",
    };
  }

  let mod: FormatterModule;
  try {
    mod = (await import("sql-formatter")) as FormatterModule;
  } catch {
    return {
      status: "format-error",
      message: "The SQL formatter could not be loaded. Try again.",
    };
  }

  const format = resolveFormatFn(mod);
  if (!format) {
    return {
      status: "format-error",
      message: "The SQL formatter module did not expose a format function.",
    };
  }

  try {
    const formatted = format(input, {
      language: dialect,
      keywordCase,
      tabWidth: indent === "4" ? 4 : 2,
      useTabs: indent === "tab",
      linesBetweenQueries,
    });
    return {
      status: "success",
      formatted,
      dialect,
      options: { dialect, keywordCase, indent, linesBetweenQueries },
      warnings: [],
    };
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    return {
      status: "format-error",
      message: raw.trim() !== "" ? raw.trim() : "The SQL could not be formatted.",
    };
  }
}