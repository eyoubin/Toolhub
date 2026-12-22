import { describe, expect, it } from "vitest";
import {
  findFormatUses,
  MAX_REPORTED_ERRORS,
  parseJsonInput,
  validateJsonSchema,
} from "../engine/validator";

const draft07Schema = JSON.stringify({
  type: "object",
  properties: {
    name: { type: "string" },
    age: { type: "integer", minimum: 0 },
  },
  required: ["name"],
  additionalProperties: false,
});

describe("parseJsonInput", () => {
  it("parses valid JSON", () => {
    expect(parseJsonInput('{"a":[1,2]}')).toEqual({ ok: true, value: { a: [1, 2] } });
  });

  it("reports a line and column for malformed JSON", () => {
    const result = parseJsonInput('{\n  "a": 1,\n  "b": }');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.line).toBe(3);
      expect(result.column).toBeGreaterThan(0);
      expect(result.message.length).toBeGreaterThan(0);
    }
  });
});

describe("validateJsonSchema with draft-07", () => {
  it("accepts a valid payload", async () => {
    const report = await validateJsonSchema(
      draft07Schema,
      JSON.stringify({ name: "Ada", age: 37 }),
      "draft-07",
    );
    expect(report.valid).toBe(true);
    expect(report.status).toBe("valid");
    expect(report.errors).toEqual([]);
    expect(report.errorCount).toBe(0);
    expect(report.draft).toBe("draft-07");
    expect(report.draftLabel).toBe("JSON Schema draft-07");
    expect(report.truncated).toBe(false);
    expect(report.schemaError).toBeNull();
    expect(report.inputError).toBeNull();
  });

  it("reports type mismatches", async () => {
    const report = await validateJsonSchema(
      draft07Schema,
      JSON.stringify({ name: "Ada", age: "old" }),
      "draft-07",
    );
    expect(report.valid).toBe(false);
    expect(report.status).toBe("invalid");
    expect(report.errorCount).toBe(1);
    expect(report.errors[0]).toMatchObject({
      instancePath: "/age",
      schemaPath: "#/properties/age/type",
      keyword: "type",
      params: { type: "integer" },
    });
  });

  it("reports a missing required property", async () => {
    const report = await validateJsonSchema(draft07Schema, JSON.stringify({ age: 2 }), "draft-07");
    expect(report.valid).toBe(false);
    const required = report.errors.find((error) => error.keyword === "required");
    expect(required).toBeDefined();
    expect(required?.instancePath).toBe("");
    expect(required?.params).toMatchObject({ missingProperty: "name" });
  });

  it("reports additional properties", async () => {
    const report = await validateJsonSchema(
      draft07Schema,
      JSON.stringify({ name: "Ada", extra: true }),
      "draft-07",
    );
    expect(report.valid).toBe(false);
    const additional = report.errors.find((error) => error.keyword === "additionalProperties");
    expect(additional).toBeDefined();
    expect(additional?.params).toMatchObject({ additionalProperty: "extra" });
  });

  it("reports enum failures with the allowed values", async () => {
    const schema = JSON.stringify({
      type: "object",
      properties: { color: { type: "string", enum: ["red", "green"] } },
      required: ["color"],
    });
    const report = await validateJsonSchema(schema, JSON.stringify({ color: "blue" }), "draft-07");
    expect(report.valid).toBe(false);
    const enumError = report.errors.find((error) => error.keyword === "enum");
    expect(enumError).toBeDefined();
    expect(enumError?.instancePath).toBe("/color");
    expect(enumError?.params).toMatchObject({ allowedValues: ["red", "green"] });
  });

  it("reports nested instance paths", async () => {
    const schema = JSON.stringify({
      type: "object",
      properties: {
        user: {
          type: "object",
          properties: {
            email: { type: "string" },
            age: { type: "integer" },
          },
          required: ["email", "age"],
        },
      },
      required: ["user"],
    });
    const report = await validateJsonSchema(
      schema,
      JSON.stringify({ user: { age: "unknown" } }),
      "draft-07",
    );
    expect(report.valid).toBe(false);
    const paths = report.errors.map((error) => error.instancePath);
    expect(paths).toContain("/user/age");
    expect(paths).toContain("/user");
  });
});

describe("validateJsonSchema with 2020-12", () => {
  const schema2020 = JSON.stringify({
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "array",
    prefixItems: [{ type: "string" }, { type: "number" }],
    items: false,
  });

  it("accepts a payload that satisfies prefixItems", async () => {
    const report = await validateJsonSchema(schema2020, '["tool", 2]', "2020-12");
    expect(report.valid).toBe(true);
    expect(report.draftLabel).toBe("JSON Schema 2020-12");
  });

  it("reports prefixItems and trailing-item failures", async () => {
    const report = await validateJsonSchema(schema2020, '[1, "tool", true]', "2020-12");
    expect(report.valid).toBe(false);
    expect(report.errors.length).toBeGreaterThan(0);
    expect(report.errors.some((error) => error.schemaPath.startsWith("#/prefixItems"))).toBe(true);
    expect(report.errors.some((error) => error.instancePath === "/1")).toBe(true);
  });

  it("exposes runtime constructors for both dynamic import paths", async () => {
    const draft07Module = await import("ajv");
    const draft2020Module = await import("ajv/dist/2020");
    expect(typeof draft07Module.default).toBe("function");
    expect(typeof draft2020Module.default).toBe("function");
    expect(typeof new draft07Module.default().compile).toBe("function");
    expect(typeof new draft2020Module.default().compile).toBe("function");
  });
});

describe("error handling and limits", () => {
  it("returns a payload error with a position for malformed payload JSON", async () => {
    const report = await validateJsonSchema(draft07Schema, '{\n  "name": }', "draft-07");
    expect(report.valid).toBe(false);
    expect(report.status).toBe("payload-error");
    expect(report.errorCount).toBe(0);
    expect(report.inputError?.source).toBe("payload");
    expect(report.inputError?.line).toBe(2);
    expect(report.inputError?.column).toBeGreaterThan(0);
    expect(report.inputError?.message.length).toBeGreaterThan(0);
  });

  it("returns a schema error for malformed schema JSON", async () => {
    const report = await validateJsonSchema('{"type": }', "{}", "draft-07");
    expect(report.valid).toBe(false);
    expect(report.status).toBe("schema-error");
    expect(report.schemaError?.line).toBe(1);
    expect(report.schemaError?.column).toBeGreaterThan(0);
    expect(report.inputError?.source).toBe("schema");
  });

  it("returns a schema error when Ajv cannot compile the schema", async () => {
    const schema = JSON.stringify({ $ref: "#/definitions/missing" });
    const report = await validateJsonSchema(schema, "{}", "draft-07");
    expect(report.valid).toBe(false);
    expect(report.status).toBe("schema-error");
    expect(report.schemaError?.message).toContain("can't resolve reference");
    expect(report.schemaError?.path).toBe("#/definitions/missing");
    expect(report.errors).toEqual([]);
  });

  it("caps the error list at 200 and keeps an honest total", async () => {
    const schema = JSON.stringify({ type: "array", items: { type: "string" } });
    const payload = JSON.stringify(Array.from({ length: 250 }, (_, index) => index));
    const report = await validateJsonSchema(schema, payload, "draft-07");
    expect(report.valid).toBe(false);
    expect(report.errorCount).toBe(250);
    expect(report.errors).toHaveLength(MAX_REPORTED_ERRORS);
    expect(report.truncated).toBe(true);
    expect(report.truncationNote).toContain("200");
    expect(report.truncationNote).toContain("250");
  });

  it("reports format keywords as info without asserting them", async () => {
    const schema = JSON.stringify({
      type: "object",
      properties: { email: { type: "string", format: "email" } },
      required: ["email"],
    });
    const report = await validateJsonSchema(
      schema,
      JSON.stringify({ email: "not-an-email" }),
      "draft-07",
    );
    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.info.some((message) => message.includes("format not asserted"))).toBe(true);
    expect(report.warnings.some((message) => message.includes("format not asserted"))).toBe(true);
  });

  it("ignores property names and literal data that look like format keywords", () => {
    expect(
      findFormatUses({
        type: "object",
        properties: { format: { type: "string" } },
        const: { format: "email" },
        enum: [{ format: "date-time" }],
      }),
    ).toEqual([]);
  });
});
