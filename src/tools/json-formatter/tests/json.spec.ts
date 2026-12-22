import { describe, expect, it } from "vitest";
import { formatJson, minifyJson, parseJson, parsePath, queryPath, sortKeysDeep } from "../engine/json";

describe("parseJson", () => {
  it("parses valid JSON", () => {
    expect(parseJson('{"a":[1,2]}')).toEqual({ ok: true, value: { a: [1, 2] } });
  });

  it("reports the line and column of a syntax error", () => {
    const result = parseJson('{\n  "a": 1,\n  "b": }');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.line).toBe(3);
      expect(result.column).toBeGreaterThan(0);
      expect(result.message.length).toBeGreaterThan(0);
    }
  });

  it("asks for input when the text is blank", () => {
    const result = parseJson("   ");
    expect(result.ok).toBe(false);
  });
});

describe("formatJson and minifyJson", () => {
  const data = { b: 1, a: { d: true, c: [3, 1] } };

  it("indents with the requested width or tabs", () => {
    expect(formatJson(data, { indent: 2, sortKeys: false })).toBe(
      '{\n  "b": 1,\n  "a": {\n    "d": true,\n    "c": [\n      3,\n      1\n    ]\n  }\n}',
    );
    expect(formatJson({ x: 1 }, { indent: "tab", sortKeys: false })).toBe('{\n\t"x": 1\n}');
  });

  it("sorts keys at every depth but keeps array order", () => {
    expect(sortKeysDeep(data)).toEqual({ a: { c: [3, 1], d: true }, b: 1 });
    expect(Object.keys(sortKeysDeep(data) as object)).toEqual(["a", "b"]);
    expect(minifyJson(data, { sortKeys: true })).toBe('{"a":{"c":[3,1],"d":true},"b":1}');
  });

  it("minifies without whitespace", () => {
    expect(minifyJson(data, { sortKeys: false })).toBe('{"b":1,"a":{"d":true,"c":[3,1]}}');
  });
});

describe("parsePath", () => {
  it("supports dots, indexes, quoted keys and wildcards", () => {
    expect(parsePath("$.store.books[0]")).toEqual(["store", "books", 0]);
    expect(parsePath('$["first name"][*]')).toEqual(["first name", "*"]);
  });

  it("rejects paths it does not understand", () => {
    expect(parsePath("store.books")).toBeNull();
    expect(parsePath("$..deep")).toBeNull();
    expect(parsePath("$[abc]")).toBeNull();
  });
});

describe("queryPath", () => {
  const doc = {
    store: {
      books: [
        { title: "A", price: 8 },
        { title: "B", price: 12 },
      ],
    },
  };

  it("returns the matching node", () => {
    expect(queryPath(doc, "$.store.books[1].title")).toEqual(["B"]);
  });

  it("fans out over wildcards", () => {
    expect(queryPath(doc, "$.store.books[*].price")).toEqual([8, 12]);
  });

  it("returns an empty list for missing keys and out-of-range indexes", () => {
    expect(queryPath(doc, "$.store.magazines")).toEqual([]);
    expect(queryPath(doc, "$.store.books[9]")).toEqual([]);
  });

  it("does not read inherited properties", () => {
    expect(queryPath({}, "$.toString")).toEqual([]);
  });
});
