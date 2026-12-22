/**
 * JSON Schema validation on top of Ajv. The Ajv runtime is loaded with dynamic
 * imports inside this module only, so it never enters catalog/manifest graphs.
 *
 * Draft mapping:
 *   draft-07 -> (await import("ajv")).default
 *   2020-12  -> (await import("ajv/dist/2020")).default
 *
 * Format assertions are intentionally not executed (no ajv-formats). A schema
 * that uses the `format` keyword is still valid, and the report surfaces a
 * non-fatal "format not asserted" notice instead.
 */

export const MAX_REPORTED_ERRORS = 200;

export type JsonSchemaDraft = "draft-07" | "2020-12";

export interface ValidationIssue {
  instancePath: string;
  schemaPath: string;
  keyword: string;
  message: string;
  params: Record<string, unknown>;
}

export interface SchemaErrorInfo {
  message: string;
  path?: string;
  line?: number;
  column?: number;
}

export interface InputErrorInfo {
  source: "schema" | "payload";
  message: string;
  line: number;
  column: number;
}

export type ValidationStatus = "valid" | "invalid" | "schema-error" | "payload-error";

export interface ValidationReport {
  valid: boolean;
  status: ValidationStatus;
  errors: ValidationIssue[];
  /** Total errors Ajv produced before the display cap was applied. */
  errorCount: number;
  draft: JsonSchemaDraft;
  draftLabel: string;
  /** Compile warnings plus non-fatal format notices. */
  warnings: string[];
  /** Ajv strict-mode warnings captured from its logger. */
  compileWarnings: string[];
  /** Non-fatal notices about format keywords that were not asserted. */
  info: string[];
  truncated: boolean;
  truncationNote: string | null;
  schemaError: SchemaErrorInfo | null;
  inputError: InputErrorInfo | null;
}

interface AjvErrorLike {
  instancePath?: string;
  schemaPath?: string;
  keyword?: string;
  message?: string;
  params?: Record<string, unknown>;
}

interface AjvValidator {
  (data: unknown): boolean;
  errors?: AjvErrorLike[] | null;
}

interface AjvInstance {
  compile: (schema: object | boolean) => AjvValidator;
}

type AjvConstructor = new (options: Record<string, unknown>) => AjvInstance;

type ParseResult =
  | { ok: true; value: unknown }
  | { ok: false; message: string; line: number; column: number };

const DRAFT_LABELS: Record<JsonSchemaDraft, string> = {
  "draft-07": "JSON Schema draft-07",
  "2020-12": "JSON Schema 2020-12",
};

/** Keys whose values are literal JSON data, not subschemas. */
const NON_SCHEMA_KEYS = new Set(["const", "default", "enum", "examples"]);

/** Keys whose values are maps of names to subschemas. */
const SCHEMA_MAP_KEYS = new Set([
  "$defs",
  "definitions",
  "dependentSchemas",
  "patternProperties",
  "properties",
]);

function offsetToLineColumn(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, Math.max(0, Math.min(offset, text.length)));
  const lines = before.split("\n");
  return { line: lines.length, column: (lines[lines.length - 1] ?? "").length + 1 };
}

/** Parse JSON with a line/column pointer, matching the json-formatter style. */
export function parseJsonInput(text: string): ParseResult {
  if (text.trim() === "") {
    return { ok: false, message: "Paste some JSON to get started.", line: 1, column: 1 };
  }
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    const explicitLine = /line (\d+) column (\d+)/.exec(raw);
    const positioned = /position (\d+)/.exec(raw);
    const token = /Unexpected token '(.)'/.exec(raw)?.[1];
    let line: number;
    let column: number;
    if (explicitLine) {
      line = Number(explicitLine[1]);
      column = Number(explicitLine[2]);
    } else {
      let offset = 0;
      if (positioned) offset = Number(positioned[1]);
      else if (token) offset = Math.max(0, text.indexOf(token));
      else if (/end of JSON input/.test(raw)) offset = text.length;
      ({ line, column } = offsetToLineColumn(text, offset));
    }
    const message = raw
      .replace(/^JSON\.parse: /, "")
      .replace(/ in JSON at position \d+.*$/, "")
      .replace(/, "[\s\S]*$/, "")
      .replace(/ is not valid JSON$/, "");
    return { ok: false, message, line, column };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function escapePointerSegment(segment: string): string {
  return segment.replace(/~/g, "~0").replace(/\//g, "~1");
}

/** Find `format` keywords in schema positions, ignoring property names/data. */
export function findFormatUses(schema: unknown): { path: string; format: string }[] {
  const found: { path: string; format: string }[] = [];

  function visit(node: unknown, path: string): void {
    if (Array.isArray(node)) {
      node.forEach((child, index) => visit(child, `${path}/${index}`));
      return;
    }
    if (!isRecord(node)) return;

    for (const [key, value] of Object.entries(node)) {
      const childPath = `${path}/${escapePointerSegment(key)}`;
      if (key === "format") {
        if (typeof value === "string") found.push({ path: childPath, format: value });
        continue;
      }
      if (SCHEMA_MAP_KEYS.has(key)) {
        if (!isRecord(value)) continue;
        for (const [name, subschema] of Object.entries(value)) {
          visit(subschema, `${childPath}/${escapePointerSegment(name)}`);
        }
        continue;
      }
      if (key === "dependencies") {
        if (!isRecord(value)) continue;
        for (const [name, dependency] of Object.entries(value)) {
          // Array dependencies are property-name lists, not schemas.
          if (!Array.isArray(dependency)) {
            visit(dependency, `${childPath}/${escapePointerSegment(name)}`);
          }
        }
        continue;
      }
      if (NON_SCHEMA_KEYS.has(key)) continue;
      visit(value, childPath);
    }
  }

  visit(schema, "#");
  return found;
}

function formatNotices(schema: unknown): string[] {
  const seen = new Set<string>();
  const notices: string[] = [];
  for (const { path, format } of findFormatUses(schema)) {
    const key = `${path}\u0000${format}`;
    if (seen.has(key)) continue;
    seen.add(key);
    notices.push(
      `format "${format}" at ${path} is present; format not asserted because format validation is disabled.`,
    );
  }
  return notices;
}

function stringifyLogArgs(args: unknown[]): string {
  return args
    .map((arg) => {
      if (typeof arg === "string") return arg;
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    })
    .join(" ");
}

async function createAjv(
  draft: JsonSchemaDraft,
  compileWarnings: string[],
): Promise<AjvInstance> {
  const logger = {
    log: () => {},
    warn: (...args: unknown[]) => {
      compileWarnings.push(stringifyLogArgs(args));
    },
    error: (...args: unknown[]) => {
      compileWarnings.push(stringifyLogArgs(args));
    },
  };
  const options = {
    allErrors: true,
    strict: "log",
    validateFormats: false,
    logger,
  };

  if (draft === "2020-12") {
    const { default: Ajv2020 } = (await import("ajv/dist/2020")) as unknown as {
      default: AjvConstructor;
    };
    return new Ajv2020(options);
  }
  const { default: Ajv } = (await import("ajv")) as unknown as {
    default: AjvConstructor;
  };
  return new Ajv(options);
}

function toSchemaError(error: unknown): SchemaErrorInfo {
  if (error instanceof Error) {
    const candidate = error as Error & {
      schemaPath?: unknown;
      missingRef?: unknown;
      missingSchema?: unknown;
    };
    const path =
      typeof candidate.schemaPath === "string"
        ? candidate.schemaPath
        : typeof candidate.missingRef === "string"
          ? candidate.missingRef
          : typeof candidate.missingSchema === "string"
            ? candidate.missingSchema
            : undefined;
    const fromMessage = /schema is invalid:\s*([^\s]+)/.exec(error.message)?.[1];
    return {
      message: error.message,
      ...(path || fromMessage ? { path: path ?? fromMessage } : {}),
    };
  }
  return { message: String(error) };
}

function normalizeError(raw: AjvErrorLike): ValidationIssue {
  return {
    instancePath: typeof raw.instancePath === "string" ? raw.instancePath : "",
    schemaPath: typeof raw.schemaPath === "string" ? raw.schemaPath : "",
    keyword: typeof raw.keyword === "string" ? raw.keyword : "unknown",
    message: typeof raw.message === "string" ? raw.message : "Validation failed.",
    params: isRecord(raw.params) ? raw.params : {},
  };
}

/** Stable order: instance path, schema path, keyword, message; Ajv order breaks ties. */
function sortErrors(errors: ValidationIssue[]): ValidationIssue[] {
  return errors
    .map((error, index) => ({ error, index }))
    .sort(
      (a, b) =>
        a.error.instancePath.localeCompare(b.error.instancePath) ||
        a.error.schemaPath.localeCompare(b.error.schemaPath) ||
        a.error.keyword.localeCompare(b.error.keyword) ||
        a.error.message.localeCompare(b.error.message) ||
        a.index - b.index,
    )
    .map(({ error }) => error);
}

function baseReport(draft: JsonSchemaDraft): Omit<
  ValidationReport,
  "valid" | "status" | "errors" | "errorCount" | "truncated" | "truncationNote"
> {
  return {
    draft,
    draftLabel: DRAFT_LABELS[draft],
    warnings: [],
    compileWarnings: [],
    info: [],
    schemaError: null,
    inputError: null,
  };
}

/**
 * Parse and validate a payload against a schema. Never throws for user input:
 * malformed JSON, an invalid schema, and validation failures are all reported.
 */
export async function validateJsonSchema(
  schemaText: string,
  payloadText: string,
  draft: JsonSchemaDraft = "draft-07",
): Promise<ValidationReport> {
  const base = baseReport(draft);

  const parsedSchema = parseJsonInput(schemaText);
  if (!parsedSchema.ok) {
    const inputError: InputErrorInfo = {
      source: "schema",
      message: parsedSchema.message,
      line: parsedSchema.line,
      column: parsedSchema.column,
    };
    return {
      ...base,
      valid: false,
      status: "schema-error",
      errors: [],
      errorCount: 0,
      truncated: false,
      truncationNote: null,
      schemaError: {
        message: `Invalid schema JSON: ${parsedSchema.message}`,
        line: parsedSchema.line,
        column: parsedSchema.column,
      },
      inputError,
    };
  }

  const parsedPayload = parseJsonInput(payloadText);
  if (!parsedPayload.ok) {
    return {
      ...base,
      valid: false,
      status: "payload-error",
      errors: [],
      errorCount: 0,
      truncated: false,
      truncationNote: null,
      inputError: {
        source: "payload",
        message: parsedPayload.message,
        line: parsedPayload.line,
        column: parsedPayload.column,
      },
    };
  }

  let validate: AjvValidator;
  try {
    const ajv = await createAjv(draft, base.compileWarnings);
    validate = ajv.compile(parsedSchema.value as object | boolean);
  } catch (error) {
    const schemaError = toSchemaError(error);
    return {
      ...base,
      valid: false,
      status: "schema-error",
      errors: [],
      errorCount: 0,
      truncated: false,
      truncationNote: null,
      schemaError,
    };
  }

  const info = formatNotices(parsedSchema.value);
  const warnings = [...base.compileWarnings, ...info];

  const valid = validate(parsedPayload.value);
  if (valid) {
    return {
      ...base,
      valid: true,
      status: "valid",
      errors: [],
      errorCount: 0,
      warnings,
      info,
      truncated: false,
      truncationNote: null,
    };
  }

  const allErrors = Array.isArray(validate.errors) ? validate.errors : [];
  const mapped = sortErrors(allErrors.map(normalizeError));
  const errorCount = mapped.length;
  const truncated = errorCount > MAX_REPORTED_ERRORS;
  const errors = truncated ? mapped.slice(0, MAX_REPORTED_ERRORS) : mapped;

  return {
    ...base,
    valid: false,
    status: "invalid",
    errors,
    errorCount,
    warnings,
    info,
    truncated,
    truncationNote: truncated
      ? `Showing the first ${MAX_REPORTED_ERRORS} of ${errorCount} validation errors. Narrow the schema or payload to inspect the rest.`
      : null,
  };
}

export { parseJson, validatePayload } from "./index";
export type {
  JsonSchemaValidationError,
  JsonSchemaValidationResult,
} from "./index";