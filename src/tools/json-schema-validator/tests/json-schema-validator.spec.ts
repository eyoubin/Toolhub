import { describe, expect, it } from "vitest";
import { parseJson, validatePayload } from "../engine";

describe("parseJson", () => {
  it("parses JSON values", () => {
    expect(parseJson('{"name":"ToolHub","enabled":true}')).toEqual({
      name: "ToolHub",
      enabled: true,
    });
  });

  it("reports malformed JSON with a clear error", () => {
    expect(() => parseJson('{"name":')).toThrow(/^Invalid JSON: /);
  });
});

describe("validatePayload with draft-07", () => {
  it("accepts a payload that satisfies the schema", async () => {
    const schema = JSON.stringify({
      type: "object",
      properties: {
        name: { type: "string" },
        age: { type: "integer", minimum: 0 },
        role: { type: "string", enum: ["admin", "editor"] },
      },
      required: ["name", "age", "role"],
      additionalProperties: false,
    });
    const payload = JSON.stringify({ name: "Anika", age: 34, role: "admin" });

    const result = await validatePayload(schema, payload, "draft-07");

    expect(result).toEqual({
      valid: true,
      errors: [],
      errorCount: 0,
      draft: "draft-07",
      warnings: [],
      truncated: false,
    });
  });

  it("reports required, type, additionalProperties, enum, and nested paths", async () => {
    const schema = JSON.stringify({
      type: "object",
      properties: {
        user: {
          type: "object",
          properties: {
            email: { type: "string" },
            role: { type: "string", enum: ["admin", "editor"] },
            address: {
              type: "object",
              properties: {
                zip: { type: "string" },
              },
              required: ["zip"],
              additionalProperties: false,
            },
          },
          required: ["email", "role", "address"],
          additionalProperties: false,
        },
      },
      required: ["user"],
      additionalProperties: false,
    });
    const payload = JSON.stringify({
      user: {
        email: 42,
        role: "owner",
        address: { zip: 12345, country: "NL" },
        active: true,
      },
    });

    const result = await validatePayload(schema, payload, "draft-07");

    expect(result.valid).toBe(false);
    expect(result.errorCount).toBeGreaterThanOrEqual(5);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          instancePath: "/user/email",
          schemaPath: "#/properties/user/properties/email/type",
          keyword: "type",
        }),
        expect.objectContaining({
          instancePath: "/user/role",
          keyword: "enum",
        }),
        expect.objectContaining({
          instancePath: "/user/address/zip",
          keyword: "type",
        }),
        expect.objectContaining({
          instancePath: "/user/address",
          keyword: "additionalProperties",
        }),
        expect.objectContaining({
          instancePath: "/user",
          keyword: "additionalProperties",
        }),
      ]),
    );
  });

  it("reports a missing required property", async () => {
    const result = await validatePayload(
      JSON.stringify({ type: "object", required: ["name"] }),
      "{}",
      "draft-07",
    );

    expect(result.valid).toBe(false);
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        instancePath: "",
        keyword: "required",
        params: expect.objectContaining({ missingProperty: "name" }),
      }),
    );
  });
});

describe("validatePayload with draft 2020-12", () => {
  it("validates tuple positions with prefixItems", async () => {
    const schema = JSON.stringify({
      type: "array",
      prefixItems: [{ type: "string" }, { type: "integer" }],
      items: false,
    });

    const validResult = await validatePayload(
      schema,
      '["tool", 2]',
      "2020-12",
    );
    const invalidResult = await validatePayload(
      schema,
      '["tool", "two"]',
      "2020-12",
    );

    expect(validResult.valid).toBe(true);
    expect(invalidResult.valid).toBe(false);
    expect(invalidResult.errors).toContainEqual(
      expect.objectContaining({
        instancePath: "/1",
        schemaPath: "#/prefixItems/1/type",
        keyword: "type",
      }),
    );
  });
});

describe("validatePayload failures and limits", () => {
  it("returns malformed payload JSON as a clear parse error", async () => {
    await expect(
      validatePayload('{"type":"object"}', '{"name":', "draft-07"),
    ).rejects.toThrow(/^Invalid JSON: /);
  });

  it("returns schema compilation failures in schemaError", async () => {
    const result = await validatePayload(
      '{"type":"not-a-real-type"}',
      "{}",
      "draft-07",
    );

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual([]);
    expect(result.errorCount).toBe(0);
    expect(result.schemaError).toMatch(/^Schema compilation failed: /);
    expect(result.truncated).toBe(false);
  });

  it("caps errors at 200 and marks the result as truncated", async () => {
    const required = Array.from({ length: 205 }, (_, index) => `field${index}`);
    const schema = JSON.stringify({ type: "object", required });

    const result = await validatePayload(schema, "{}", "draft-07");

    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(200);
    expect(result.errorCount).toBe(205);
    expect(result.truncated).toBe(true);
  });

  it("warns that format keywords are annotations only", async () => {
    const result = await validatePayload(
      '{"type":"string","format":"email"}',
      '"not-an-email"',
      "draft-07",
    );

    expect(result.valid).toBe(true);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatch(/info/i);
    expect(result.warnings[0]).toMatch(/format/i);
    expect(result.warnings[0]).toMatch(/email/i);
  });
});