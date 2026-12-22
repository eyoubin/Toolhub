import type { MockOptions, MockResult } from "./types";
import { MAX_SCHEMA_BYTES, MAX_DEPTH, MAX_ARRAY_ITEMS, MAX_NODES, DEFAULT_ARRAY_ITEMS, DEFAULT_SEED, inputByteLength } from "./types";
import { resolveSeed, createRng } from "./prng";
import { parseJsonErrorPosition } from "./position";

const ALPHABET = [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"];
const UNSUPPORTED = ["not", "if", "then", "else", "dependentSchemas", "dependencies", "unevaluatedProperties", "patternProperties", "propertyNames", "contains", "prefixItems"];

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function generateMock(schemaText: string, options: MockOptions = {}): MockResult {
  if (schemaText.trim() === "") return { state: "empty-input" };
  const maxBytes = options.maxBytes ?? MAX_SCHEMA_BYTES;
  const byteLength = inputByteLength(schemaText);
  if (byteLength > maxBytes) return { state: "too-large", byteLength, maxBytes };
  let parsed: unknown;
  try { parsed = JSON.parse(schemaText); } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { state: "parse-error", message, ...parseJsonErrorPosition(schemaText, message) };
  }
  if (typeof parsed !== "boolean" && !isObj(parsed)) return { state: "parse-error", message: "Schema must be an object or boolean.", line: 1, column: 1 };
  const seed = resolveSeed(options.seed ?? DEFAULT_SEED);
  const rng = createRng(seed);
  const warnings: string[] = [];
  const addWarning = (msg: string) => { if (!warnings.includes(msg)) warnings.push(msg); };
  const maxDepth = options.maxDepth ?? MAX_DEPTH;
  const maxNodes = options.maxNodes ?? MAX_NODES;
  const maxArrayItems = options.maxArrayItems ?? MAX_ARRAY_ITEMS;
  const includeOptional = options.includeOptional ?? true;
  const refStack: string[] = [];
  const rootSchema = parsed;
  let nodes = 0;
  let nodesWarned = false;
  let depthWarned = false;

  const resolveRef = (ref: string): unknown => {
    if (ref === "#") return rootSchema;
    if (!ref.startsWith("#/")) return undefined;
    let cur: unknown = rootSchema;
    for (const raw of ref.slice(2).split("/")) {
      const key = raw.replace(/~1/g, "/").replace(/~0/g, "~");
      if (!isObj(cur) || !(key in cur)) return undefined;
      cur = cur[key];
    }
    return cur;
  };

  const matchesType = (v: unknown, t: unknown): boolean => {
    if (t === "integer") return typeof v === "number" && Number.isInteger(v);
    if (t === "number") return typeof v === "number";
    if (t === "null") return v === null;
    if (t === "array") return Array.isArray(v);
    if (t === "object") return isObj(v);
    return typeof v === t;
  };

  function generateNode(schema: unknown, depth: number): unknown {
    nodes++;
    if (nodes > maxNodes) {
      if (!nodesWarned) { nodesWarned = true; addWarning(`Maximum node count (${maxNodes}) exceeded; remaining values were set to null.`); }
      return null;
    }
    if (depth > maxDepth) {
      if (!depthWarned) { depthWarned = true; addWarning(`Maximum depth (${maxDepth}) exceeded; remaining values were set to null.`); }
      return null;
    }
    if (typeof schema === "boolean") {
      if (schema) return {};
      addWarning("Boolean schema false has no instances; generated null.");
      return null;
    }
    if (!isObj(schema)) return null;
    let s: Record<string, unknown> = schema;
    for (;;) {
      if (typeof s.$ref === "string") {
        const ref = s.$ref;
        if (!ref.startsWith("#")) { addWarning(`Non-local $ref "${ref}" is not supported; generated null.`); return null; }
        const target = resolveRef(ref);
        if (target === undefined) { addWarning(`Unresolved $ref "${ref}"; generated null.`); return null; }
        if (refStack.includes(ref)) { addWarning(`Recursive $ref stopped at ${ref}.`); return null; }
        refStack.push(ref);
        try { return generateNode(target, depth + 1); } finally { refStack.pop(); }
      }
      if (Array.isArray(s.allOf)) {
        const merged: Record<string, unknown> = { ...s };
        const props: Record<string, unknown> = isObj(s.properties) ? { ...s.properties } : {};
        const req: string[] = Array.isArray(s.required) ? s.required.filter((x: unknown) => typeof x === "string") : [];
        let isObject = isObj(s.properties) || s.type === "object";
        for (const part of s.allOf) {
          if (!isObj(part)) continue;
          Object.assign(merged, part);
          if (isObj(part.properties)) { Object.assign(props, part.properties); isObject = true; }
          if (Array.isArray(part.required)) for (const r of part.required) if (typeof r === "string" && !req.includes(r)) req.push(r);
          if (part.type === "object") isObject = true;
        }
        delete merged.allOf;
        if (Object.keys(props).length > 0 || isObj(s.properties)) merged.properties = props;
        if (req.length > 0 || Array.isArray(s.required)) merged.required = req;
        if (isObject) merged.type = "object";
        s = merged;
        continue;
      }
      const variants = Array.isArray(s.oneOf) ? s.oneOf : Array.isArray(s.anyOf) ? s.anyOf : null;
      if (variants) {
        const first = variants.find((v: unknown) => typeof v === "boolean" || isObj(v));
        if (first !== undefined) { s = first as Record<string, unknown>; continue; }
      }
      break;
    }
    for (const k of UNSUPPORTED) if (k in s) addWarning(`Unsupported keyword "${k}" was ignored.`);
    if ("const" in s) return s.const;
    if (Array.isArray(s.enum) && s.enum.length > 0) {
      const values = s.enum as unknown[];
      if (s.type !== undefined) {
        const types = Array.isArray(s.type) ? s.type : [s.type];
        const matched = values.filter((v) => types.some((t: unknown) => matchesType(v, t)));
        if (matched.length > 0) return rng.pick(matched);
        addWarning("No enum value matched the declared type; picked any value.");
      }
      return rng.pick(values);
    }
    if ("default" in s && !s.type && !s.properties && !s.items && !s.$ref && !s.enum && !("const" in s) && !s.allOf && !s.anyOf && !s.oneOf) return s.default;
    let type: string;
    if (typeof s.type === "string") type = s.type;
    else if (Array.isArray(s.type)) {
      const chosen = s.type.find((x: unknown) => x !== "null") ?? s.type[0];
      type = typeof chosen === "string" ? chosen : "string";
    } else if (isObj(s.properties)) type = "object";
    else if (s.items !== undefined) type = "array";
    else type = "string";

    if (type === "object") {
      const out: Record<string, unknown> = {};
      const props: Record<string, unknown> = isObj(s.properties) ? s.properties : {};
      const req: string[] = Array.isArray(s.required) ? s.required.filter((x: unknown) => typeof x === "string") : [];
      for (const [k, v] of Object.entries(props)) {
        if (req.includes(k) || includeOptional) out[k] = generateNode(v, depth + 1);
      }
      for (const k of req) {
        if (!(k in props)) { out[k] = generateNode({ type: "string" }, depth + 1); addWarning(`Required property ${k} is not declared in properties.`); }
      }
      if (isObj(s.additionalProperties)) addWarning("additionalProperties schema is not generated.");
      return out;
    }
    if (type === "array") {
      const out: unknown[] = [];
      if (Array.isArray(s.items)) {
        for (const item of s.items) out.push(generateNode(item, depth + 1));
        return out;
      }
      const minRaw = typeof s.minItems === "number" ? s.minItems : undefined;
      const maxRaw = typeof s.maxItems === "number" ? s.maxItems : undefined;
      if (minRaw !== undefined && minRaw > maxArrayItems) addWarning("minItems exceeds maxArrayItems; count was capped.");
      const lower = Math.max(0, Math.floor(minRaw ?? 0));
      const upper = Math.min(maxRaw ?? Infinity, maxArrayItems);
      const preferred = Math.max(minRaw ?? DEFAULT_ARRAY_ITEMS, DEFAULT_ARRAY_ITEMS);
      let count = Math.min(Math.max(preferred, lower), upper);
      if (!Number.isFinite(count) || count < 0) count = 0;
      count = Math.floor(count);
      const itemSchema = s.items !== undefined ? s.items : { type: "string" };
      for (let i = 0; i < count; i++) out.push(generateNode(itemSchema, depth + 1));
      return out;
    }
    if (type === "string") {
      const fmt = typeof s.format === "string" ? s.format.toLowerCase() : "";
      const pad = (n: number) => (n < 10 ? "0" + n : String(n));
      let fixed: string | null = null;
      if (fmt === "email") fixed = `user${rng.int(100, 999)}@example.com`;
      else if (fmt === "date" || fmt === "date-time") {
        const day = new Date(Date.UTC(2026, 0, 1) + rng.int(0, 3650) * 86400000).toISOString().slice(0, 10);
        fixed = fmt === "date" ? day : `${day}T${pad(rng.int(0, 23))}:${pad(rng.int(0, 59))}:00Z`;
      } else if (fmt === "uri") fixed = `https://example.com/${rng.int(1000, 9999)}`;
      else if (fmt === "uuid") {
        const h = (n: number) => Array.from({ length: n }, () => rng.int(0, 15).toString(16)).join("");
        const variant = "89ab"[rng.int(0, 3)];
        fixed = `${h(8)}-${h(4)}-4${h(3)}-${variant}${h(3)}-${h(12)}`;
      } else if (fmt === "ipv4") fixed = [0, 0, 0, 0].map(() => rng.int(1, 254)).join(".");
      if (s.pattern !== undefined) addWarning("pattern is not enforced; generated strings may not match it.");
      let min = Math.max(0, Number(s.minLength) | 0);
      let max = Number(s.maxLength) | 0;
      if (!(max > 0)) max = 24;
      if (max > 256) { addWarning("maxLength above 256 was capped."); max = 256; }
      if (min > max) { addWarning("minLength exceeds maxLength; used maxLength."); min = max; }
      if (fixed !== null) return fixed;
      const len = Math.min(Math.max(min, 8), max);
      let out = "";
      for (let i = 0; i < len; i++) out += rng.pick(ALPHABET);
      return out;
    }
    if (type === "number" || type === "integer") {
      const integer = type === "integer";
      const incMin = typeof s.minimum === "number" ? s.minimum : undefined;
      const incMax = typeof s.maximum === "number" ? s.maximum : undefined;
      const exMin = typeof s.exclusiveMinimum === "number" ? s.exclusiveMinimum : undefined;
      const exMax = typeof s.exclusiveMaximum === "number" ? s.exclusiveMaximum : undefined;
      let min = incMin;
      let max = incMax;
      let exLo = false;
      let exHi = false;
      if (exMin !== undefined && (min === undefined || exMin >= min)) { min = exMin; exLo = true; }
      if (exMax !== undefined && (max === undefined || exMax <= max)) { max = exMax; exHi = true; }
      if (min !== undefined && max !== undefined && min > max) { addWarning("minimum exceeds maximum; used minimum."); max = min; exHi = false; }
      if (min === undefined) min = 1;
      if (max === undefined) max = 100;
      if (min > max) { addWarning("minimum exceeds maximum; used minimum."); max = min; exHi = false; }
      let lo = integer ? Math.ceil(min) : min;
      let hi = integer ? Math.floor(max) : max;
      const eps = 0.000001;
      if (exLo) lo += integer ? 1 : eps;
      if (exHi) hi -= integer ? 1 : eps;
      if (hi < lo) lo = hi;
      let value: number;
      if (integer) value = rng.int(Math.round(lo), Math.round(hi));
      else {
        const raw = hi === lo ? lo : lo + rng.next() * (hi - lo);
        value = Math.min(hi, Math.max(lo, Math.round(raw * 100) / 100));
      }
      const m = typeof s.multipleOf === "number" && s.multipleOf > 0 ? s.multipleOf : 0;
      if (m > 0) {
        const first = Math.ceil(lo / m) * m;
        const last = Math.floor(hi / m) * m;
        if (first > last + 1e-9) addWarning("multipleOf cannot be satisfied within the bounds.");
        else {
          let k = Math.round(value / m) * m;
          if (k < first) k = first;
          if (k > last) k = last;
          value = integer ? Math.round(k) : Number(k.toFixed(2));
        }
      }
      return value;
    }
    if (type === "boolean") return rng.bool(0.5);
    if (type === "null") return null;
    return null;
  }

  try {
    const value = generateNode(rootSchema, 0);
    const output = JSON.stringify(value, null, 2) ?? "null";
    return { state: "success", value, output, seed, warnings, usedNodes: nodes };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { state: "parse-error", message: "Mock generation failed: " + message, line: 1, column: 1 };
  }
}
