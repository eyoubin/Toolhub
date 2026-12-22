import type {
  DeclarationStyle,
  InferOptions,
  InferResult,
  InferStats,
  NullableStyle,
} from "./types";

export type {
  DeclarationStyle,
  InferFailure,
  InferOptions,
  InferResult,
  InferStats,
  InferSuccess,
  NullableStyle,
} from "./types";

type PrimitiveKind = "string" | "number" | "boolean" | "null" | "unknown";

interface PrimitiveModel {
  kind: "primitive";
  name: PrimitiveKind;
}

interface ArrayModel {
  kind: "array";
  element: Model;
}

interface PropertyModel {
  type: Model;
  optional: boolean;
}

interface ObjectModel {
  kind: "object";
  properties: Map<string, PropertyModel>;
}

interface UnionModel {
  kind: "union";
  types: Model[];
}

type Model = PrimitiveModel | ArrayModel | ObjectModel | UnionModel;

interface Declaration {
  name: string;
  kind: "interface" | "type";
  body: string[];
  alias?: string;
}

interface Context {
  style: DeclarationStyle;
  exportNames: boolean;
  nullableStyle: NullableStyle;
  rootName: string;
  names: WeakMap<ObjectModel, string>;
  usedNames: Set<string>;
  declarations: Declaration[];
}

const RESERVED = new Set([
  "break", "case", "catch", "class", "const", "continue", "debugger",
  "default", "delete", "do", "else", "enum", "export", "extends", "false",
  "finally", "for", "function", "if", "import", "in", "instanceof", "new",
  "null", "return", "super", "switch", "this", "throw", "true", "try",
  "typeof", "var", "void", "while", "with", "as", "implements", "interface",
  "let", "package", "private", "protected", "public", "static", "yield",
]);

const IRREGULAR_SINGULAR: Record<string, string> = {
  people: "person",
  children: "child",
  men: "man",
  women: "woman",
  teeth: "tooth",
  feet: "foot",
  mice: "mouse",
  geese: "goose",
};

const primitive = (name: PrimitiveKind): PrimitiveModel => ({ kind: "primitive", name });

function makeUnion(types: Model[]): Model {
  const flat: Model[] = [];
  const add = (model: Model): void => {
    if (model.kind === "union") model.types.forEach(add);
    else flat.push(model);
  };
  types.forEach(add);

  const unique: Model[] = [];
  const seen = new Set<string>();
  for (const model of flat) {
    if (model.kind === "primitive") {
      const key = `primitive:${model.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
    }
    unique.push(model);
  }
  if (unique.length === 1) return unique[0]!;
  return { kind: "union", types: unique } satisfies UnionModel;
}

function mergeObjects(a: ObjectModel, b: ObjectModel): ObjectModel {
  const properties = new Map<string, PropertyModel>();
  for (const [key, property] of a.properties) {
    properties.set(key, {
      type: property.type,
      optional: property.optional || !b.properties.has(key),
    });
  }
  for (const [key, property] of b.properties) {
    const existing = properties.get(key);
    if (existing) {
      properties.set(key, {
        type: mergeModels(existing.type, property.type),
        optional: existing.optional || property.optional,
      });
    } else {
      properties.set(key, { type: property.type, optional: true });
    }
  }
  return { kind: "object", properties } satisfies ObjectModel;
}

function mergeModels(a: Model, b: Model): Model {
  if (a.kind === "union" || b.kind === "union") return makeUnion([a, b]);
  if (a.kind === "object" && b.kind === "object") return mergeObjects(a, b);
  if (a.kind === "array" && b.kind === "array") {
    return { kind: "array", element: mergeModels(a.element, b.element) } satisfies ArrayModel;
  }
  if (a.kind === "primitive" && b.kind === "primitive" && a.name === b.name) return a;
  return makeUnion([a, b]);
}

function inferValue(value: unknown, path: string, warnings: string[]): Model {
  if (value === null) return primitive("null");
  if (Array.isArray(value)) {
    if (value.length === 0) {
      warnings.push(`Empty array at ${path} was inferred as unknown[].`);
      return { kind: "array", element: primitive("unknown") } satisfies ArrayModel;
    }
    let merged: Model | null = null;
    for (let index = 0; index < value.length; index += 1) {
      const model = inferValue(value[index], `${path}[${index}]`, warnings);
      merged = merged ? mergeModels(merged, model) : model;
    }
    return { kind: "array", element: merged ?? primitive("unknown") } satisfies ArrayModel;
  }
  if (typeof value === "object") {
    const properties = new Map<string, PropertyModel>();
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      properties.set(key, {
        type: inferValue(child, `${path}.${key}`, warnings),
        optional: false,
      });
    }
    return { kind: "object", properties } satisfies ObjectModel;
  }
  if (typeof value === "string") return primitive("string");
  if (typeof value === "number") return primitive("number");
  if (typeof value === "boolean") return primitive("boolean");
  return primitive("unknown");
}

function isNullable(model: Model): boolean {
  if (model.kind === "primitive") return model.name === "null";
  if (model.kind === "union") return model.types.some(isNullable);
  return false;
}

function stripNull(model: Model): Model | null {
  if (model.kind === "primitive" && model.name === "null") return null;
  if (model.kind !== "union") return model;
  const remaining = model.types.filter(
    (member) => !(member.kind === "primitive" && member.name === "null"),
  );
  if (remaining.length === 0) return null;
  if (remaining.length === 1) return remaining[0]!;
  return { kind: "union", types: remaining } satisfies UnionModel;
}

function toPascal(value: string): string {
  const words = value
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "";
  let name = words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
  if (/^[0-9]/.test(name)) name = `Type${name}`;
  return name;
}

function uniqueName(base: string, used: Set<string>): string {
  const normalized = base || "Item";
  let name = normalized;
  let suffix = 2;
  while (used.has(name)) {
    name = `${normalized}${suffix}`;
    suffix += 1;
  }
  return name;
}

function singularize(value: string): string {
  const lower = value.toLowerCase();
  if (IRREGULAR_SINGULAR[lower]) return IRREGULAR_SINGULAR[lower]!;
  if (lower.endsWith("ies") && value.length > 3) return `${value.slice(0, -3)}y`;
  if (lower.endsWith("ses") && value.length > 3) return value.slice(0, -2);
  if (
    lower.endsWith("ss") ||
    lower.endsWith("us") ||
    lower.endsWith("news") ||
    lower.endsWith("series") ||
    lower.endsWith("species")
  ) {
    return value;
  }
  if (lower.endsWith("s") && value.length > 1) return value.slice(0, -1);
  return value;
}

function propertyKey(key: string): string {
  const identifier = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key);
  return identifier && !RESERVED.has(key) ? key : JSON.stringify(key);
}

function renderModel(model: Model, preferred: string, context: Context): string {
  if (model.kind === "primitive") return model.name;
  if (model.kind === "array") {
    const element = renderModel(model.element, singularize(preferred), context);
    return model.element.kind === "union" ? `(${element})[]` : `${element}[]`;
  }
  if (model.kind === "union") {
    return model.types
      .map((member) => renderModel(member, preferred, context))
      .join(" | ");
  }
  return declareObject(model, preferred, context, false);
}

function declareObject(
  model: ObjectModel,
  preferred: string,
  context: Context,
  root: boolean,
): string {
  const cached = context.names.get(model);
  if (cached) return cached;

  const name = root
    ? context.rootName
    : uniqueName(toPascal(preferred) || "Item", context.usedNames);
  context.names.set(model, name);
  context.usedNames.add(name);

  const declaration: Declaration = {
    name,
    kind: context.style,
    body: [],
  };
  context.declarations.push(declaration);

  for (const [key, property] of model.properties) {
    let type = property.type;
    let optional = property.optional;
    if (context.nullableStyle === "optional" && isNullable(type)) {
      const stripped = stripNull(type);
      if (stripped) {
        type = stripped;
        optional = true;
      }
    }
    declaration.body.push(
      `${propertyKey(key)}${optional ? "?" : ""}: ${renderModel(type, key, context)};`,
    );
  }

  return name;
}

function countUnions(model: Model, seen: Set<Model> = new Set()): number {
  if (seen.has(model)) return 0;
  seen.add(model);
  if (model.kind === "union") {
    return 1 + model.types.reduce((total, member) => total + countUnions(member, seen), 0);
  }
  if (model.kind === "array") return countUnions(model.element, seen);
  if (model.kind === "object") {
    let total = 0;
    for (const property of model.properties.values()) {
      total += countUnions(property.type, seen);
    }
    return total;
  }
  return 0;
}

function formatDeclaration(declaration: Declaration, exportPrefix: string): string {
  if (declaration.alias !== undefined) {
    return `${exportPrefix}type ${declaration.name} = ${declaration.alias};`;
  }
  const body = declaration.body.map((line) => `  ${line}`).join("\n");
  if (declaration.kind === "interface") {
    return `${exportPrefix}interface ${declaration.name} {\n${body}\n}`;
  }
  return `${exportPrefix}type ${declaration.name} = {\n${body}\n};`;
}

export function parseJsonSample(
  text: string,
): { ok: true; value: unknown } | { ok: false; error: string; line: number; column: number } {
  if (text.trim() === "") {
    return { ok: false, error: "Enter a JSON sample.", line: 1, column: 1 };
  }
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "Invalid JSON.";
    const lineColumn = /line (\d+) column (\d+)/i.exec(message);
    if (lineColumn) {
      return {
        ok: false,
        error: message,
        line: Number(lineColumn[1]),
        column: Number(lineColumn[2]),
      };
    }
    const position = /position (\d+)/i.exec(message);
    if (position) {
      const offset = Number(position[1]);
      const before = text.slice(0, offset);
      const lines = before.split(/\r\n|\r|\n/);
      return {
        ok: false,
        error: message,
        line: lines.length,
        column: (lines[lines.length - 1] ?? "").length + 1,
      };
    }
    return { ok: false, error: message, line: 1, column: 1 };
  }
}

export function inferTypeScript(text: string, options: InferOptions = {}): InferResult {
  const parsed = parseJsonSample(text);
  if (!parsed.ok) return parsed;

  const warnings: string[] = [];
  const root = inferValue(parsed.value, "$", warnings);
  const style = options.style ?? "interface";
  const rootName = uniqueName(toPascal(options.rootName ?? "Root") || "Root", new Set());
  const context: Context = {
    style,
    exportNames: options.exportNames ?? true,
    nullableStyle: options.nullableStyle ?? "union",
    rootName,
    names: new WeakMap(),
    usedNames: new Set([rootName]),
    declarations: [],
  };

  let declarations: Declaration[];
  if (root.kind === "object") {
    declareObject(root, rootName, context, true);
    declarations = context.declarations;
  } else {
    const alias = renderModel(root, `${rootName}Item`, context);
    declarations = [
      { name: rootName, kind: "type", body: [], alias },
      ...context.declarations,
    ];
  }

  const exportPrefix = context.exportNames ? "export " : "";
  const code = declarations.map((declaration) => formatDeclaration(declaration, exportPrefix)).join("\n\n");
  const stats: InferStats = {
    typeCount: declarations.length,
    unionCount: countUnions(root),
  };
  return { ok: true, code, stats, warnings };
}