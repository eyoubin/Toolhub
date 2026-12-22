import { describe, expect, it } from "vitest";
import {
  DEFAULT_SEED,
  generateMock,
  inputByteLength,
  type MockOptions,
  type MockResult,
} from "../engine";

type SuccessResult = Extract<MockResult, { state: "success" }>;

function success(schema: unknown, options?: MockOptions): SuccessResult {
  const text = typeof schema === "string" ? schema : JSON.stringify(schema);
  const result = generateMock(text, options);
  expect(result.state).toBe("success");
  if (result.state !== "success") {
    throw new Error(`expected success but got ${result.state}`);
  }
  return result;
}

describe("determinism", () => {
  it("produces identical output for the same schema and seed", () => {
    const schema = {
      type: "object",
      properties: {
        token: { type: "string" },
        count: { type: "integer", minimum: 1, maximum: 100 },
        label: { type: "string", enum: ["alpha", "beta", "gamma", "delta"] },
        enabled: { type: "boolean" },
      },
      required: ["token", "count", "label", "enabled"],
    };

    const first = success(schema, { seed: "stable-seed" });
    const second = success(schema, { seed: "stable-seed" });

    expect(second.output).toBe(first.output);
    expect(second.value).toEqual(first.value);
    expect(second.seed).toBe("stable-seed");
    expect(first.warnings).toEqual([]);
  });

  it("differs across seeds for random strings and enum picks", () => {
    const schema = {
      type: "object",
      properties: {
        token: { type: "string" },
        label: { type: "string", enum: ["alpha", "beta", "gamma", "delta"] },
      },
      required: ["token", "label"],
    };

    const first = success(schema, { seed: "seed-one" });
    const second = success(schema, { seed: "seed-two" });

    expect(second.value).not.toEqual(first.value);
  });

  it("falls back to the default seed for omitted or blank values", () => {
    const schema = { type: "string" };

    expect(success(schema).seed).toBe(DEFAULT_SEED);
    expect(success(schema, { seed: "   " }).seed).toBe(DEFAULT_SEED);
  });
});

describe("object properties", () => {
  const schema = {
    type: "object",
    properties: {
      name: { type: "string" },
      nickname: { type: "string" },
    },
    required: ["name"],
  };

  it("includes optional properties by default and when enabled", () => {
    const byDefault = success(schema);
    const enabled = success(schema, { includeOptional: true });

    expect(Object.keys(byDefault.value as Record<string, unknown>).sort()).toEqual([
      "name",
      "nickname",
    ]);
    expect(Object.keys(enabled.value as Record<string, unknown>).sort()).toEqual([
      "name",
      "nickname",
    ]);
  });

  it("omits optional properties when includeOptional is false", () => {
    const result = success(schema, { includeOptional: false });
    const value = result.value as Record<string, unknown>;

    expect(Object.keys(value)).toEqual(["name"]);
    expect(typeof value.name).toBe("string");
  });

  it("warns when a required property is missing from properties", () => {
    const result = success({
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name", "id"],
    });
    const value = result.value as Record<string, unknown>;

    expect(typeof value.name).toBe("string");
    expect(typeof value.id).toBe("string");
    expect(result.warnings).toContain(
      "Required property id is not declared in properties.",
    );
  });

  it("generates nested objects", () => {
    const result = success({
      type: "object",
      properties: {
        profile: {
          type: "object",
          properties: {
            name: { type: "string" },
            age: { type: "integer", minimum: 18, maximum: 80 },
          },
          required: ["name"],
        },
      },
      required: ["profile"],
    });
    const profile = (result.value as { profile: { name: unknown; age: number } }).profile;

    expect(typeof profile).toBe("object");
    expect(typeof profile.name).toBe("string");
    expect(Number.isInteger(profile.age)).toBe(true);
    expect(profile.age).toBeGreaterThanOrEqual(18);
    expect(profile.age).toBeLessThanOrEqual(80);
  });
});

describe("enum and const", () => {
  it("returns const values exactly", () => {
    expect(success({ type: "string", const: "fixed-value" }).value).toBe(
      "fixed-value",
    );
    expect(success({ const: 42 }).value).toBe(42);
    expect(success({ type: "object", const: { a: 1 } }).value).toEqual({ a: 1 });
  });

  it("returns a single-member enum exactly", () => {
    expect(success({ type: "string", enum: ["only-member"] }).value).toBe(
      "only-member",
    );
  });

  it("picks enum members from the declared type filter", () => {
    const schema = {
      type: "string",
      enum: [1, "one", 2, "two", true],
    };
    const result = success(schema, { seed: "enum-filter" });

    expect(typeof result.value).toBe("string");
    expect(["one", "two"]).toContain(result.value);
    expect(result.warnings).toEqual([]);
  });

  it("filters integer enums by type", () => {
    const schema = {
      type: "integer",
      enum: ["x", 10, "y", 20],
    };
    const result = success(schema, { seed: "enum-integer" });

    expect(Number.isInteger(result.value)).toBe(true);
    expect([10, 20]).toContain(result.value);
  });
});

describe("string formats", () => {
  it("generates email addresses", () => {
    const value = success({ type: "string", format: "email" }).value;
    expect(value).toMatch(/^user\d{3}@example\.com$/);
  });

  it("generates valid date strings in YYYY-MM-DD form", () => {
    const value = success({ type: "string", format: "date" }).value as string;
    expect(value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Date(value).toISOString().slice(0, 10)).toBe(value);
  });

  it("generates ISO date-time strings", () => {
    const value = success({ type: "string", format: "date-time" }).value as string;
    expect(value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/);
    expect(Number.isFinite(Date.parse(value))).toBe(true);
  });

  it("generates https URI strings", () => {
    const value = success({ type: "string", format: "uri" }).value;
    expect(value).toMatch(/^https:\/\/example\.com\/\d{4}$/);
  });

  it("generates uuid v4 strings", () => {
    const value = success({ type: "string", format: "uuid" }).value;
    expect(value).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("generates valid ipv4 addresses", () => {
    const value = success({ type: "string", format: "ipv4" }).value as string;
    const parts = value.split(".");

    expect(value).toMatch(/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/);
    expect(parts).toHaveLength(4);
    for (const part of parts) {
      const octet = Number(part);
      expect(Number.isInteger(octet)).toBe(true);
      expect(octet).toBeGreaterThanOrEqual(1);
      expect(octet).toBeLessThanOrEqual(254);
    }
  });
});

describe("number and integer bounds", () => {
  it("respects inclusive integer minimum and maximum", () => {
    const value = success({
      type: "integer",
      minimum: 5,
      maximum: 10,
    }).value;

    expect(Number.isInteger(value)).toBe(true);
    expect(value).toBeGreaterThanOrEqual(5);
    expect(value).toBeLessThanOrEqual(10);
  });

  it("respects inclusive number minimum and maximum", () => {
    const value = success({
      type: "number",
      minimum: 0.5,
      maximum: 1.5,
    }).value;

    expect(typeof value).toBe("number");
    expect(value).toBeGreaterThanOrEqual(0.5);
    expect(value).toBeLessThanOrEqual(1.5);
  });

  it("respects exclusiveMinimum", () => {
    const value = success({
      type: "integer",
      exclusiveMinimum: 0,
      maximum: 3,
    }).value;

    expect(Number.isInteger(value)).toBe(true);
    expect(value).toBeGreaterThan(0);
    expect(value).toBeLessThanOrEqual(3);
  });

  it("respects exclusiveMaximum", () => {
    const value = success({
      type: "number",
      minimum: 0,
      exclusiveMaximum: 1,
    }).value;

    expect(typeof value).toBe("number");
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  });

  it("respects multipleOf for numbers", () => {
    const value = success({
      type: "number",
      minimum: 0,
      maximum: 10,
      multipleOf: 2.5,
    }).value as number;

    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThanOrEqual(10);
    expect(Math.abs(value / 2.5 - Math.round(value / 2.5))).toBeLessThan(1e-9);
  });

  it("respects multipleOf for integers", () => {
    const value = success({
      type: "integer",
      minimum: 1,
      maximum: 23,
      multipleOf: 5,
    }).value as number;

    expect(Number.isInteger(value)).toBe(true);
    expect(value % 5).toBe(0);
    expect(value).toBeGreaterThanOrEqual(1);
    expect(value).toBeLessThanOrEqual(23);
  });

  it("uses the default 1..100 range when bounds are omitted", () => {
    const integer = success({ type: "integer" }, { seed: "range-int" }).value;
    const number = success({ type: "number" }, { seed: "range-num" }).value;

    expect(Number.isInteger(integer)).toBe(true);
    expect(integer).toBeGreaterThanOrEqual(1);
    expect(integer).toBeLessThanOrEqual(100);
    expect(typeof number).toBe("number");
    expect(number).toBeGreaterThanOrEqual(1);
    expect(number).toBeLessThanOrEqual(100);
  });
});

describe("arrays", () => {
  it("generates items matching the item schema with minItems and maxItems", () => {
    const result = success({
      type: "array",
      items: { type: "integer", minimum: 0, maximum: 5 },
      minItems: 3,
      maxItems: 5,
    });
    const value = result.value as number[];

    expect(Array.isArray(value)).toBe(true);
    expect(value.length).toBeGreaterThanOrEqual(3);
    expect(value.length).toBeLessThanOrEqual(5);
    for (const item of value) {
      expect(Number.isInteger(item)).toBe(true);
      expect(item).toBeGreaterThanOrEqual(0);
      expect(item).toBeLessThanOrEqual(5);
    }
  });

  it("defaults to two array items", () => {
    const result = success({ type: "array", items: { type: "string" } });
    const value = result.value as unknown[];

    expect(value).toHaveLength(2);
    for (const item of value) {
      expect(typeof item).toBe("string");
    }
  });

  it("supports tuple item schemas", () => {
    const result = success({
      type: "array",
      items: [
        { type: "string" },
        { type: "integer", minimum: 1, maximum: 1 },
      ],
    });
    const value = result.value as unknown[];

    expect(value).toHaveLength(2);
    expect(typeof value[0]).toBe("string");
    expect(value[1]).toBe(1);
  });

  it("warns and clamps when minItems exceeds maxArrayItems", () => {
    const result = success(
      {
        type: "array",
        items: { type: "string" },
        minItems: 5,
      },
      { maxArrayItems: 2 },
    );
    const value = result.value as unknown[];

    expect(result.warnings).toContain(
      "minItems exceeds maxArrayItems; count was capped.",
    );
    expect(value.length).toBeLessThanOrEqual(2);
    expect(typeof value[0]).toBe("string");
  });
});

describe("references", () => {
  it("resolves local $ref values under definitions", () => {
    const result = success({
      type: "object",
      properties: { user: { $ref: "#/definitions/User" } },
      required: ["user"],
      definitions: {
        User: {
          type: "object",
          properties: { id: { type: "integer", minimum: 1, maximum: 9 } },
          required: ["id"],
        },
      },
    });
    const value = result.value as { user: { id: number } };

    expect(Number.isInteger(value.user.id)).toBe(true);
    expect(result.warnings).toEqual([]);
  });

  it("resolves local $ref values under $defs", () => {
    const result = success({
      type: "object",
      properties: { tag: { $ref: "#/$defs/Tag" } },
      required: ["tag"],
      $defs: {
        Tag: {
          type: "object",
          properties: { label: { type: "string" } },
          required: ["label"],
        },
      },
    });
    const value = result.value as { tag: { label: unknown } };

    expect(typeof value.tag.label).toBe("string");
    expect(result.warnings).toEqual([]);
  });

  it("resolves the root ref # and stops recursion", () => {
    const result = success({
      type: "object",
      properties: {
        name: { type: "string" },
        child: { $ref: "#" },
      },
      required: ["name"],
    });
    const value = result.value as { name: unknown; child: { name: unknown; child: unknown } };

    expect(typeof value.name).toBe("string");
    expect(typeof value.child).toBe("object");
    expect(typeof value.child.name).toBe("string");
    expect(value.child.child).toBeNull();
    expect(result.warnings).toContain("Recursive $ref stopped at #.");
  });

  it("warns and generates null for unknown refs", () => {
    const result = success({
      type: "object",
      properties: { missing: { $ref: "#/definitions/Nope" } },
      required: ["missing"],
    });
    const value = result.value as Record<string, unknown>;

    expect(value.missing).toBeNull();
    expect(result.warnings).toContain(
      'Unresolved $ref "#/definitions/Nope"; generated null.',
    );
  });

  it("terminates recursive refs with a warning", () => {
    const result = success({
      $ref: "#/definitions/Node",
      definitions: {
        Node: {
          type: "object",
          properties: {
            value: { type: "integer", minimum: 1, maximum: 10 },
            next: { $ref: "#/definitions/Node" },
          },
          required: ["value"],
        },
      },
    });
    const value = result.value as { value: unknown; next: unknown };

    expect(Number.isInteger(value.value)).toBe(true);
    expect(value.next).toBeNull();
    expect(result.warnings).toContain(
      "Recursive $ref stopped at #/definitions/Node.",
    );
    expect(() => JSON.stringify(result.value)).not.toThrow();
  });
});

describe("composition", () => {
  it("merges allOf object schemas and required keys", () => {
    const result = success({
      allOf: [
        {
          type: "object",
          properties: { a: { type: "string" } },
          required: ["a"],
        },
        {
          type: "object",
          properties: { b: { type: "integer", minimum: 2, maximum: 2 } },
          required: ["b"],
        },
      ],
    });
    const value = result.value as Record<string, unknown>;

    expect(typeof value.a).toBe("string");
    expect(value.b).toBe(2);
    expect(result.warnings).toEqual([]);
  });

  it("uses the first matching schema for oneOf", () => {
    const result = success({
      oneOf: [{ const: "first" }, { const: "second" }],
    });

    expect(result.value).toBe("first");
  });

  it("uses the first matching schema for anyOf", () => {
    const result = success({
      anyOf: [{ const: "alpha" }, { const: "beta" }],
    });

    expect(result.value).toBe("alpha");
  });
});

describe("warnings and additionalProperties", () => {
  it("warns that pattern is not enforced", () => {
    const result = success({
      type: "string",
      pattern: "^[a-z]+$",
    });

    expect(typeof result.value).toBe("string");
    expect(result.warnings).toContain(
      "pattern is not enforced; generated strings may not match it.",
    );
  });

  it("warns for unsupported not and if keywords", () => {
    const result = success({
      type: "object",
      properties: { a: { type: "string" } },
      not: { required: ["a"] },
      if: { properties: { a: { const: "x" } } },
    });

    expect(result.warnings).toContain(
      'Unsupported keyword "not" was ignored.',
    );
    expect(result.warnings).toContain(
      'Unsupported keyword "if" was ignored.',
    );
  });

  it("warns for object additionalProperties schemas and adds no extra keys", () => {
    const result = success({
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
      additionalProperties: { type: "number" },
    });

    expect(result.warnings).toContain(
      "additionalProperties schema is not generated.",
    );
    expect(Object.keys(result.value as Record<string, unknown>)).toEqual([
      "name",
    ]);
  });

  it("adds no extra keys when additionalProperties is false", () => {
    const result = success({
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
      additionalProperties: false,
    });

    expect(Object.keys(result.value as Record<string, unknown>)).toEqual([
      "name",
    ]);
    expect(result.warnings).toEqual([]);
  });
});

describe("generation limits", () => {
  it("limits depth with a maxDepth override and warns", () => {
    const result = success(
      {
        type: "object",
        properties: {
          a: {
            type: "object",
            properties: {
              b: {
                type: "object",
                properties: { c: { type: "string" } },
              },
            },
          },
        },
      },
      { maxDepth: 1 },
    );
    const value = result.value as { a: { b: unknown } };

    expect(result.warnings).toContain(
      "Maximum depth (1) exceeded; remaining values were set to null.",
    );
    expect(typeof value.a).toBe("object");
    expect(value.a.b).toBeNull();
    expect(JSON.stringify(result.value)).not.toContain('"c"');
  });

  it("limits node count with a maxNodes override and warns", () => {
    const result = success(
      {
        type: "array",
        items: { type: "string" },
        minItems: 5,
      },
      { maxNodes: 3, seed: "nodes" },
    );
    const value = result.value as unknown[];

    expect(result.warnings).toContain(
      "Maximum node count (3) exceeded; remaining values were set to null.",
    );
    expect(value).toHaveLength(5);
    expect(typeof value[0]).toBe("string");
    expect(typeof value[1]).toBe("string");
    expect(value.slice(2)).toEqual([null, null, null]);
    const nonNull = value.filter((item) => item !== null);
    expect(nonNull.length).toBeLessThanOrEqual(3);
  });
});

describe("input handling and roots", () => {
  it("reports invalid JSON as a parse-error with line and column", () => {
    const multiLine = generateMock('{\n  "a": 1,\n  "b": }');
    expect(multiLine.state).toBe("parse-error");
    if (multiLine.state === "parse-error") {
      expect(multiLine.message.length).toBeGreaterThan(0);
      expect(multiLine.line).toBe(3);
      expect(multiLine.column).toBeGreaterThanOrEqual(1);
    }

    const singleLine = generateMock('{"a": }');
    expect(singleLine.state).toBe("parse-error");
    if (singleLine.state === "parse-error") {
      expect(singleLine.line).toBe(1);
      expect(singleLine.column).toBeGreaterThanOrEqual(1);
    }
  });

  it("rejects non-object, non-boolean roots", () => {
    for (const text of ['"hello"', "[1, 2]", "42", "null"]) {
      const result = generateMock(text);
      expect(result).toEqual({
        state: "parse-error",
        message: "Schema must be an object or boolean.",
        line: 1,
        column: 1,
      });
    }
  });

  it("handles boolean schemas true and false", () => {
    const truthy = success("true");
    expect(truthy.value).toEqual({});
    expect(truthy.output).toBe("{}");
    expect(truthy.warnings).toEqual([]);

    const falsy = success("false");
    expect(falsy.value).toBeNull();
    expect(falsy.output).toBe("null");
    expect(falsy.warnings).toContain(
      "Boolean schema false has no instances; generated null.",
    );
  });

  it("reports empty and whitespace-only input", () => {
    expect(generateMock("")).toEqual({ state: "empty-input" });
    expect(generateMock("  \n\t ")).toEqual({ state: "empty-input" });
  });

  it("reports too-large input via the maxBytes override", () => {
    const text = '{"type":"string"}';
    const byteLength = inputByteLength(text);
    const tooLarge = generateMock(text, { maxBytes: byteLength - 1 });

    expect(tooLarge).toEqual({
      state: "too-large",
      byteLength,
      maxBytes: byteLength - 1,
    });

    const atLimit = generateMock(text, { maxBytes: byteLength });
    expect(atLimit.state).toBe("success");
  });

  it("generates a scalar string root schema", () => {
    const result = success({ type: "string" });

    expect(typeof result.value).toBe("string");
    expect(result.value).toMatch(/^[A-Za-z0-9]{8}$/);
    expect(JSON.parse(result.output)).toBe(result.value);
  });

  it("serializes output as JSON matching the generated value", () => {
    const result = success({
      type: "object",
      properties: {
        a: { type: "string" },
        b: { type: "integer", minimum: 1, maximum: 5 },
      },
      required: ["a", "b"],
    });

    expect(JSON.parse(result.output)).toEqual(result.value);
    expect(result.output).toContain("\n");
    expect(result.usedNodes).toBeGreaterThan(0);
  });
});