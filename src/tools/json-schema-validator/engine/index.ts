export type JsonSchemaDraft = "draft-07" | "2020-12";

export interface JsonSchemaValidationError {
  instancePath: string;
  schemaPath: string;
  keyword: string;
  message: string;
  params: Record<string, unknown>;
}

export interface JsonSchemaValidationResult {
  valid: boolean;
  errors: JsonSchemaValidationError[];
  errorCount: number;
  draft: JsonSchemaDraft;
  warnings: string[];
  schemaError?: string;
  truncated: boolean;
}

type AjvError = {
  instancePath: string;
  schemaPath: string;
  keyword: string;
  message?: string;
  params?: Record<string, unknown>;
};

type AjvValidator = ((payload: unknown) => boolean) & {
  errors?: AjvError[] | null;
};

type AjvInstance = {
  compile: (schema: boolean | Record<string, unknown>) => AjvValidator;
};

type AjvConstructor = new (options: {
  allErrors: boolean;
  strict: boolean;
}) => AjvInstance;

const MAX_ERRORS = 200;

function resolveAjvConstructor(
  candidate: unknown,
  moduleName: string,
): AjvConstructor {
  if (typeof candidate === "function") {
    return candidate as AjvConstructor;
  }

  if (
    typeof candidate === "object" &&
    candidate !== null &&
    "default" in candidate
  ) {
    return resolveAjvConstructor(
      (candidate as { default: unknown }).default,
      moduleName,
    );
  }

  throw new Error(`${moduleName} did not expose an Ajv constructor.`);
}

async function loadDraft07Ajv(): Promise<AjvConstructor> {
  const ajvModule = await import("ajv");
  const { default: Ajv } = ajvModule;
  return resolveAjvConstructor(Ajv ?? ajvModule, "ajv");
}

async function loadDraft2020Ajv(): Promise<AjvConstructor> {
  const ajvModule = await import("ajv/dist/2020");
  const { default: Ajv2020 } = ajvModule;
  return resolveAjvConstructor(Ajv2020 ?? ajvModule, "ajv/dist/2020");
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`Invalid JSON: ${errorMessage(error)}`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const NON_SCHEMA_KEYS = new Set(["const", "default", "enum", "examples"]);
const SCHEMA_MAP_KEYS = new Set([
  "$defs",
  "definitions",
  "dependentSchemas",
  "patternProperties",
  "properties",
]);

function collectFormats(
  value: unknown,
  formats: Set<string>,
  seen: WeakSet<object>,
): void {
  if (!isRecord(value) && !Array.isArray(value)) {
    return;
  }

  if (seen.has(value)) {
    return;
  }

  seen.add(value);

  if (Array.isArray(value)) {
    for (const item of value) {
      collectFormats(item, formats, seen);
    }
    return;
  }

  for (const [key, child] of Object.entries(value)) {
    if (key === "format") {
      if (typeof child === "string") {
        formats.add(child);
      }
      continue;
    }

    if (NON_SCHEMA_KEYS.has(key)) {
      continue;
    }

    if (SCHEMA_MAP_KEYS.has(key)) {
      if (!isRecord(child)) {
        continue;
      }
      for (const subschema of Object.values(child)) {
        collectFormats(subschema, formats, seen);
      }
      continue;
    }

    if (key === "dependencies" && isRecord(child)) {
      for (const dependency of Object.values(child)) {
        if (!Array.isArray(dependency)) {
          collectFormats(dependency, formats, seen);
        }
      }
      continue;
    }

    collectFormats(child, formats, seen);
  }
}

function formatWarnings(schema: unknown): string[] {
  const formats = new Set<string>();
  collectFormats(schema, formats, new WeakSet<object>());

  return Array.from(formats)
    .sort()
    .map(
      (format) =>
        `Info: format "${format}" is present; format not asserted because format validation is disabled.`,
    );
}

function mapError(error: AjvError): JsonSchemaValidationError {
  return {
    instancePath: error.instancePath,
    schemaPath: error.schemaPath,
    keyword: error.keyword,
    message: error.message ?? "Validation failed.",
    params: error.params ?? {},
  };
}

export async function validatePayload(
  schemaText: string,
  payloadText: string,
  draft: JsonSchemaDraft,
): Promise<JsonSchemaValidationResult> {
  const schema = parseJson(schemaText);
  const payload = parseJson(payloadText);
  const warnings = formatWarnings(schema);
  const loadAjv = draft === "2020-12" ? loadDraft2020Ajv : loadDraft07Ajv;

  let validate: AjvValidator;

  try {
    const Ajv = await loadAjv();
    const ajv = new Ajv({ allErrors: true, strict: false });
    validate = ajv.compile(schema as boolean | Record<string, unknown>);
  } catch (error) {
    return {
      valid: false,
      errors: [],
      errorCount: 0,
      draft,
      warnings,
      schemaError: `Schema compilation failed: ${errorMessage(error)}`,
      truncated: false,
    };
  }

  const valid = validate(payload);
  const allErrors = (validate.errors ?? []).map(mapError);
  const truncated = allErrors.length > MAX_ERRORS;
  const errors = truncated ? allErrors.slice(0, MAX_ERRORS) : allErrors;

  return {
    valid,
    errors,
    errorCount: allErrors.length,
    draft,
    warnings,
    truncated,
  };
}