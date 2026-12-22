import { describe, expect, it } from "vitest";
import {
  MAX_INPUT_BYTES,
  MAX_MATCHES,
  evaluateJsonPath,
  validateJsonPathExpression,
} from "../engine/jsonpath";

const SAMPLE = JSON.stringify(
  {
    store: {
      book: [
        {
          category: "reference",
          author: "Nigel Rees",
          title: "Sayings of the Century",
          price: 8.95,
        },
        {
          category: "fiction",
          author: "Evelyn Waugh",
          title: "Sword of Honour",
          price: 12.99,
        },
        {
          category: "fiction",
          author: "Herman Melville",
          title: "Moby Dick",
          isbn: "0-553-21311-3",
          price: 8.99,
        },
        {
          category: "fiction",
          author: "J. R. R. Tolkien",
          title: "The Lord of the Rings",
          isbn: "0-395-19395-8",
          price: 22.99,
        },
      ],
      bicycle: { color: "red", price: 19.95 },
    },
  },
  null,
  2,
);

describe("constants", () => {
  it("exposes the documented caps", () => {
    expect(MAX_INPUT_BYTES).toBe(2 * 1024 * 1024);
    expect(MAX_MATCHES).toBe(200);
  });
});

describe("basic evaluation", () => {
  it("evaluates $.store.book[*].author with exact paths and values", async () => {
    const result = await evaluateJsonPath(SAMPLE, "$.store.book[*].author");
    expect(result).toEqual({
      status: "success",
      matches: [
        { path: "$['store']['book'][0]['author']", value: "Nigel Rees" },
        { path: "$['store']['book'][1]['author']", value: "Evelyn Waugh" },
        { path: "$['store']['book'][2]['author']", value: "Herman Melville" },
        { path: "$['store']['book'][3]['author']", value: "J. R. R. Tolkien" },
      ],
      totalMatches: 4,
      shownMatches: 4,
      truncated: false,
      warnings: [],
    });
  });

  it("supports nested object and array access", async () => {
    expect(await evaluateJsonPath(SAMPLE, "$.store.bicycle.color")).toEqual({
      status: "success",
      matches: [{ path: "$['store']['bicycle']['color']", value: "red" }],
      totalMatches: 1,
      shownMatches: 1,
      truncated: false,
      warnings: [],
    });
    expect(await evaluateJsonPath(SAMPLE, "$.store.book[1].title")).toEqual({
      status: "success",
      matches: [{ path: "$['store']['book'][1]['title']", value: "Sword of Honour" }],
      totalMatches: 1,
      shownMatches: 1,
      truncated: false,
      warnings: [],
    });
  });

  it("supports wildcard selection", async () => {
    const result = await evaluateJsonPath(SAMPLE, "$.store.bicycle.*");
    expect(result).toEqual({
      status: "success",
      matches: [
        { path: "$['store']['bicycle']['color']", value: "red" },
        { path: "$['store']['bicycle']['price']", value: 19.95 },
      ],
      totalMatches: 2,
      shownMatches: 2,
      truncated: false,
      warnings: [],
    });
  });

  it("supports recursive descent", async () => {
    const result = await evaluateJsonPath(SAMPLE, "$..author");
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.totalMatches).toBe(4);
    expect(result.matches.map((match) => match.path)).toEqual([
      "$['store']['book'][0]['author']",
      "$['store']['book'][1]['author']",
      "$['store']['book'][2]['author']",
      "$['store']['book'][3]['author']",
    ]);
  });

  it("returns the root for $", async () => {
    const result = await evaluateJsonPath('{"a":1}', "$");
    expect(result).toEqual({
      status: "success",
      matches: [{ path: "$", value: { a: 1 } }],
      totalMatches: 1,
      shownMatches: 1,
      truncated: false,
      warnings: [],
    });
  });

  it("returns zero matches as a success, not an error", async () => {
    const result = await evaluateJsonPath(SAMPLE, "$.store.book[?(@.price > 100)].title");
    expect(result).toEqual({
      status: "success",
      matches: [],
      totalMatches: 0,
      shownMatches: 0,
      truncated: false,
      warnings: [],
    });
  });
});

describe("filter expressions (safe evaluator)", () => {
  it("evaluates comparison filters with exact paths", async () => {
    const result = await evaluateJsonPath(SAMPLE, "$.store.book[?(@.price < 10)].title");
    expect(result).toEqual({
      status: "success",
      matches: [
        { path: "$['store']['book'][0]['title']", value: "Sayings of the Century" },
        { path: "$['store']['book'][2]['title']", value: "Moby Dick" },
      ],
      totalMatches: 2,
      shownMatches: 2,
      truncated: false,
      warnings: [],
    });
  });

  it("supports logical and member expressions in filters", async () => {
    const result = await evaluateJsonPath(
      SAMPLE,
      "$.store.book[?(@.category == 'fiction' && @.price < 10)].author",
    );
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.matches).toEqual([
      { path: "$['store']['book'][2]['author']", value: "Herman Melville" },
    ]);
  });
});

describe("error states", () => {
  it("reports invalid JSON with line and column", async () => {
    const result = await evaluateJsonPath('{\n  "a": 1,\n  "b": }', "$.a");
    expect(result).toEqual({
      status: "parse-error",
      message: "Unexpected token '}'",
      line: 3,
      column: 8,
    });
  });

  it("reports a positioned JSON error for modern V8 messages", async () => {
    const result = await evaluateJsonPath('{"a": 1,}', "$.a");
    expect(result).toEqual({
      status: "parse-error",
      message: "Expected double-quoted property name",
      line: 1,
      column: 9,
    });
  });

  it("rejects empty and malformed expressions", async () => {
    expect(await evaluateJsonPath(SAMPLE, "")).toEqual({
      status: "invalid-expression",
      message: "Enter a JSONPath expression.",
    });
    expect(await evaluateJsonPath(SAMPLE, "   ")).toEqual({
      status: "invalid-expression",
      message: "Enter a JSONPath expression.",
    });
    expect(await evaluateJsonPath(SAMPLE, "$.[")).toEqual({
      status: "invalid-expression",
      message: "Unclosed '[' in JSONPath expression.",
    });
    expect(await evaluateJsonPath(SAMPLE, "$.store.book[")).toEqual({
      status: "invalid-expression",
      message: "Unclosed '[' in JSONPath expression.",
    });
    expect(await evaluateJsonPath(SAMPLE, "$.store.book]")).toEqual({
      status: "invalid-expression",
      message: "Unexpected ']' at character 13.",
    });
    expect(await evaluateJsonPath(SAMPLE, "store.book")).toEqual({
      status: "invalid-expression",
      message: "JSONPath expressions must start with '$'.",
    });
    expect(await evaluateJsonPath(SAMPLE, "$.store.")).toEqual({
      status: "invalid-expression",
      message: "JSONPath expression cannot end with '.'.",
    });
  });

  it("reports malformed filter expressions from the safe evaluator", async () => {
    expect(await evaluateJsonPath(SAMPLE, "$.store.book[?(@.price ===)].title")).toEqual({
      status: "invalid-expression",
      message: "Expected expression after === at character 14",
    });
  });

  it("reports empty input for blank JSON", async () => {
    expect(await evaluateJsonPath("", "$.a")).toEqual({ status: "empty-input" });
    expect(await evaluateJsonPath("  \n\t ", "$.a")).toEqual({ status: "empty-input" });
  });

  it("reports too-large using the maxBytes override", async () => {
    expect(await evaluateJsonPath('{"a":1}', "$.a", { maxBytes: 2 })).toEqual({
      status: "too-large",
      byteLength: 7,
      maxBytes: 2,
    });
  });
});

describe("display cap", () => {
  it("cuts display to maxMatches while reporting the true total", async () => {
    const result = await evaluateJsonPath('{"items":[1,2,3,4,5]}', "$.items[*]", {
      maxMatches: 2,
    });
    expect(result).toEqual({
      status: "success",
      matches: [
        { path: "$['items'][0]", value: 1 },
        { path: "$['items'][1]", value: 2 },
      ],
      totalMatches: 5,
      shownMatches: 2,
      truncated: true,
      warnings: ["Showing first 2 of 5 matches."],
    });
  });

  it("uses the 200-match default cap", async () => {
    const items = Array.from({ length: 250 }, (_, index) => index);
    const result = await evaluateJsonPath(JSON.stringify({ items }), "$.items[*]");
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.totalMatches).toBe(250);
    expect(result.shownMatches).toBe(200);
    expect(result.matches).toHaveLength(200);
    expect(result.truncated).toBe(true);
    expect(result.warnings).toEqual(["Showing first 200 of 250 matches."]);
  });
});

describe("safety", () => {
  it("does not execute JavaScript from crafted filter expressions", async () => {
    const scope = globalThis as { __pwned?: unknown };
    delete scope.__pwned;

    const attempts = [
      "$[?(this.constructor.constructor('globalThis.__pwned=1')())]",
      "$[?(@.constructor.constructor('globalThis.__pwned=2')())]",
      "$[?(@.store.constructor.constructor('globalThis.__pwned=3')())]",
    ];
    for (const expression of attempts) {
      const result = await evaluateJsonPath(SAMPLE, expression);
      expect(result.status).toBe("invalid-expression");
    }
    expect(scope.__pwned).toBeUndefined();
    expect("__pwned" in globalThis).toBe(false);
  });

  it("rejects non-string constructors inside filters", async () => {
    const result = await evaluateJsonPath(SAMPLE, "$[?(@.a.constructor.constructor('return 1')())]");
    expect(result.status).toBe("invalid-expression");
  });

  it("validates expression structure without evaluating it", () => {
    expect(validateJsonPathExpression("$.store.book[*].author")).toEqual({ ok: true });
    expect(validateJsonPathExpression("$.[")).toEqual({
      ok: false,
      message: "Unclosed '[' in JSONPath expression.",
    });
  });
});