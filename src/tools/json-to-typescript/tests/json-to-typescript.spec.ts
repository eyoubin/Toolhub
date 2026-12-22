import { describe, expect, it } from "vitest";
import { inferTypeScript, parseJsonSample } from "../engine";

const SIMPLE_OBJECT = '{"name":"Ada","age":36,"active":true}';

describe("inferTypeScript simple and nested objects", () => {
  it("produces exact output for a simple object", () => {
    expect(inferTypeScript(SIMPLE_OBJECT)).toEqual({
      ok: true,
      code: "export interface Root {\n  name: string;\n  age: number;\n  active: boolean;\n}",
      stats: { typeCount: 1, unionCount: 0 },
      warnings: [],
    });
  });

  it("declares nested objects with deduplicated names", () => {
    const result = inferTypeScript('{"user":{"id":1,"profile":{"city":"Paris"}}}');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toBe(
      "export interface Root {\n  user: User;\n}\n\n" +
        "export interface User {\n  id: number;\n  profile: Profile;\n}\n\n" +
        "export interface Profile {\n  city: string;\n}",
    );
    expect(result.stats.typeCount).toBe(3);
  });
});

describe("inferTypeScript arrays", () => {
  it("marks keys missing from some array items as optional", () => {
    const result = inferTypeScript('[{"id":1,"name":"Ada"},{"id":2}]');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toBe(
      "export type Root = RootItem[];\n\n" +
        "export interface RootItem {\n  id: number;\n  name?: string;\n}",
    );
  });

  it("renders mixed primitive arrays as a parenthesized union", () => {
    const result = inferTypeScript('{"values":[1,"two",true]}');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toBe(
      "export interface Root {\n  values: (number | string | boolean)[];\n}",
    );
    expect(result.stats).toEqual({ typeCount: 1, unionCount: 1 });
  });

  it("renders empty arrays as unknown[] and warns", () => {
    const result = inferTypeScript('{"items":[]}');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toBe("export interface Root {\n  items: unknown[];\n}");
    expect(result.warnings).toEqual(["Empty array at $.items was inferred as unknown[]."]);
    expect(result.stats).toEqual({ typeCount: 1, unionCount: 0 });
  });
});

describe("inferTypeScript null handling", () => {
  const sample = '[{"name":"Ada","age":36},{"name":"Bo","age":null}]';

  it("renders null as a union member by default", () => {
    const result = inferTypeScript(sample);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toBe(
      "export type Root = RootItem[];\n\n" +
        "export interface RootItem {\n  name: string;\n  age: number | null;\n}",
    );
    expect(result.stats.unionCount).toBe(1);
  });

  it("collapses a nullable property to optional in optional style", () => {
    const result = inferTypeScript(sample, { nullableStyle: "optional" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toBe(
      "export type Root = RootItem[];\n\n" +
        "export interface RootItem {\n  name: string;\n  age?: number;\n}",
    );
  });

  it("keeps a null-only property typed as null", () => {
    const result = inferTypeScript('{"middle":null}', { nullableStyle: "optional" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toBe("export interface Root {\n  middle: null;\n}");
  });
});

describe("inferTypeScript property keys", () => {
  it("quotes reserved and invalid identifiers but keeps valid ones", () => {
    const result = inferTypeScript(
      '{"class":1,"first-name":"Ada","$valid_ok":true,"2fa":false}',
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toBe(
      "export interface Root {\n" +
        '  "class": number;\n' +
        '  "first-name": string;\n' +
        "  $valid_ok: boolean;\n" +
        '  "2fa": boolean;\n' +
        "}",
    );
  });
});

describe("inferTypeScript root naming", () => {
  it("sanitizes root names into PascalCase identifiers", () => {
    expect(inferTypeScript('{"id":1}', { rootName: "my-json sample" })).toMatchObject({
      ok: true,
      code: "export interface MyJsonSample {\n  id: number;\n}",
    });
    expect(inferTypeScript('{"id":1}', { rootName: "123 data" })).toMatchObject({
      ok: true,
      code: "export interface Type123Data {\n  id: number;\n}",
    });
  });

  it("suffixes nested names that collide with the root name", () => {
    const result = inferTypeScript('{"root":{"value":1}}');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toBe(
      "export interface Root {\n  root: Root2;\n}\n\n" +
        "export interface Root2 {\n  value: number;\n}",
    );
  });
});

describe("inferTypeScript declaration style and exports", () => {
  it("uses type aliases when requested", () => {
    const result = inferTypeScript('{"id":1}', { style: "type" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toBe("export type Root = {\n  id: number;\n};");
  });

  it("omits the export keyword when exports are disabled", () => {
    const result = inferTypeScript('{"id":1}', { exportNames: false });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toBe("interface Root {\n  id: number;\n}");
  });
});

describe("inferTypeScript determinism", () => {
  it("returns identical output for repeated runs", () => {
    const sample =
      '{"items":[{"id":1,"label":"a"},{"id":2}],"mixed":[1,"x"],"meta":null}';
    const first = inferTypeScript(sample);
    const second = inferTypeScript(sample);
    expect(first.ok).toBe(true);
    expect(second).toEqual(first);
  });
});

describe("parseJsonSample", () => {
  it("reports the line and column of invalid JSON", () => {
    const parsed = parseJsonSample('{\n  "a": 1,\n}');
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.line).toBe(3);
    expect(parsed.column).toBe(1);
    expect(parsed.error.length).toBeGreaterThan(0);
  });

  it("propagates invalid JSON location through inferTypeScript", () => {
    const result = inferTypeScript('{\n  "a": 1,\n}');
    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ line: 3, column: 1 });
  });

  it("asks for input when the sample is blank", () => {
    expect(parseJsonSample("   ")).toEqual({
      ok: false,
      error: "Enter a JSON sample.",
      line: 1,
      column: 1,
    });
  });
});
