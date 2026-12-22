import { describe, expect, it } from "vitest";
import {
  MAX_CHANGES,
  MAX_DEPTH,
  MAX_INPUT_BYTES,
  diffJson,
  formatChangeValue,
  inputByteLength,
  parseJsonSide,
  positionFromOffset,
  stringifyJsonValue,
} from "../engine/diff";

describe("limits", () => {
  it("exposes the documented caps", () => {
    expect(MAX_INPUT_BYTES).toBe(2 * 1024 * 1024);
    expect(MAX_CHANGES).toBe(5000);
    expect(MAX_DEPTH).toBe(200);
  });
});

describe("diffJson equality", () => {
  it("reports identical documents as equal with no changes", () => {
    const result = diffJson('{"a": 1, "b": [true, null, "x"]}', '{"a": 1, "b": [true, null, "x"]}');
    expect(result).toEqual({
      status: "success",
      changes: [],
      counts: { added: 0, removed: 0, changed: 0, typeChanged: 0 },
      equal: true,
      truncated: false,
      warnings: [],
    });
  });

  it("ignores object key order", () => {
    const result = diffJson('{"a": 1, "b": 2}', '{"b": 2, "a": 1}');
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.equal).toBe(true);
    expect(result.changes).toEqual([]);
  });

  it("emits nothing for identical nested subtrees even when keys are reordered", () => {
    const result = diffJson(
      '{"a": {"x": [1, {"y": 2}], "z": 3}, "b": 1}',
      '{"b": 1, "a": {"z": 3, "x": [1, {"y": 2}]}}',
    );
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.equal).toBe(true);
    expect(result.changes).toEqual([]);
  });

  it("treats -0 and 0 as equal", () => {
    expect(diffJson("-0", "0")).toEqual({
      status: "success",
      changes: [],
      counts: { added: 0, removed: 0, changed: 0, typeChanged: 0 },
      equal: true,
      truncated: false,
      warnings: [],
    });
    const nested = diffJson('{"a": -0, "b": [0]}', '{"a": 0, "b": [-0]}');
    expect(nested.status).toBe("success");
    if (nested.status !== "success") return;
    expect(nested.equal).toBe(true);
    expect(nested.changes).toEqual([]);
  });
});

describe("diffJson object changes", () => {
  it("reports added, removed, changed and type-changed values with exact paths", () => {
    const result = diffJson(
      '{"keep": 1, "gone": true, "change": "a", "type": 1}',
      '{"keep": 1, "new": [1], "change": "b", "type": "1"}',
    );
    expect(result).toEqual({
      status: "success",
      changes: [
        { path: "$.gone", kind: "removed", before: true, after: undefined },
        { path: "$.change", kind: "changed", before: "a", after: "b" },
        { path: "$.type", kind: "type-changed", before: 1, after: "1" },
        { path: "$.new", kind: "added", before: undefined, after: [1] },
      ],
      counts: { added: 1, removed: 1, changed: 1, typeChanged: 1 },
      equal: false,
      truncated: false,
      warnings: [],
    });
  });

  it("visits left keys in left order, then right-only keys in right order", () => {
    const result = diffJson(
      '{"z": 1, "a": 2}',
      '{"b": 3, "a": 9, "z": 1}',
    );
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.changes).toEqual([
      { path: "$.a", kind: "changed", before: 2, after: 9 },
      { path: "$.b", kind: "added", before: undefined, after: 3 },
    ]);
  });

  it("distinguishes null values from missing keys", () => {
    const removed = diffJson('{"a": null}', "{}");
    expect(removed.status).toBe("success");
    if (removed.status !== "success") return;
    expect(removed.changes).toEqual([
      { path: "$.a", kind: "removed", before: null, after: undefined },
    ]);
    expect(removed.counts).toEqual({ added: 0, removed: 1, changed: 0, typeChanged: 0 });

    const added = diffJson("{}", '{"a": null}');
    expect(added.status).toBe("success");
    if (added.status !== "success") return;
    expect(added.changes).toEqual([
      { path: "$.a", kind: "added", before: undefined, after: null },
    ]);

    const retyped = diffJson('{"a": null}', '{"a": 1}');
    expect(retyped.status).toBe("success");
    if (retyped.status !== "success") return;
    expect(retyped.changes).toEqual([
      { path: "$.a", kind: "type-changed", before: null, after: 1 },
    ]);
  });

  it("reports a whole subtree as type-changed without descending", () => {
    const result = diffJson('{"a": {"b": 1}}', '{"a": [1]}');
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.changes).toEqual([
      {
        path: "$.a",
        kind: "type-changed",
        before: { b: 1 },
        after: [1],
      },
    ]);
  });

  it("uses the root path for scalar roots", () => {
    const result = diffJson("null", "false");
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.changes).toEqual([
      { path: "$", kind: "type-changed", before: null, after: false },
    ]);
  });
});

describe("diffJson paths and escaping", () => {
  it("builds nested object and array paths", () => {
    const result = diffJson(
      '{"a.b": {"weird key": [1, 2]}, "quote\\"name": 1, "": 2, "$dollar": 3}',
      '{"a.b": {"weird key": [1, 3]}, "quote\\"name": 4, "": 9, "$dollar": 6}',
    );
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.changes.map((change) => change.path)).toEqual([
      '$["a.b"]["weird key"][1]',
      '$["quote\\"name"]',
      '$[""]',
      '$["$dollar"]',
    ]);
    expect(result.changes[0]).toEqual({
      path: '$["a.b"]["weird key"][1]',
      kind: "changed",
      before: 2,
      after: 3,
    });
  });

  it("uses bracket paths for non-identifier keys and plain paths for identifiers", () => {
    const result = diffJson(
      '{"plain_1": 1, "with space": 1, "1abc": 1}',
      '{"plain_1": 2, "with space": 2, "1abc": 2}',
    );
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.changes.map((change) => change.path)).toEqual([
      "$.plain_1",
      '$["with space"]',
      '$["1abc"]',
    ]);
  });
});

describe("diffJson arrays", () => {
  it("treats arrays as ordered and reports reorders as changes", () => {
    const result = diffJson("[1, 2, 3]", "[1, 3, 2]");
    expect(result).toEqual({
      status: "success",
      changes: [
        { path: "$[1]", kind: "changed", before: 2, after: 3 },
        { path: "$[2]", kind: "changed", before: 3, after: 2 },
      ],
      counts: { added: 0, removed: 0, changed: 2, typeChanged: 0 },
      equal: false,
      truncated: false,
      warnings: [],
    });
  });

  it("reports extra left array items as removed", () => {
    const result = diffJson("[1, 2, 3]", "[1]");
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.changes).toEqual([
      { path: "$[1]", kind: "removed", before: 2, after: undefined },
      { path: "$[2]", kind: "removed", before: 3, after: undefined },
    ]);
  });

  it("reports extra right array items as added", () => {
    const result = diffJson("[1]", "[1, 2, 3]");
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.changes).toEqual([
      { path: "$[1]", kind: "added", before: undefined, after: 2 },
      { path: "$[2]", kind: "added", before: undefined, after: 3 },
    ]);
  });

  it("orders index changes ascending, then left extras, then right extras", () => {
    const result = diffJson("[1, 2, 3]", "[1, 4]");
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.changes).toEqual([
      { path: "$[1]", kind: "changed", before: 2, after: 4 },
      { path: "$[2]", kind: "removed", before: 3, after: undefined },
    ]);
  });

  it("reports nested array and object paths", () => {
    const result = diffJson(
      '{"items": [{"id": 1, "tags": ["a"]}, {"id": 2}]}',
      '{"items": [{"id": 1, "tags": ["a", "b"]}, {"id": 3}]}',
    );
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.changes).toEqual([
      {
        path: "$.items[0].tags[1]",
        kind: "added",
        before: undefined,
        after: "b",
      },
      { path: "$.items[1].id", kind: "changed", before: 2, after: 3 },
    ]);
  });
});

describe("diffJson input states", () => {
  it("reports empty input per side", () => {
    expect(diffJson("", "{}")).toEqual({ status: "empty-input", side: "left" });
    expect(diffJson("{}", "  \n\t ")).toEqual({ status: "empty-input", side: "right" });
    expect(diffJson(" ", "")).toEqual({ status: "empty-input", side: "left" });
  });

  it("reports too-large input per side using the maxBytes override", () => {
    expect(diffJson('{"a":1}', "{}", { maxBytes: 3 })).toEqual({
      status: "too-large",
      side: "left",
      byteLength: 7,
      maxBytes: 3,
    });
    expect(diffJson("1", "12345", { maxBytes: 4 })).toEqual({
      status: "too-large",
      side: "right",
      byteLength: 5,
      maxBytes: 4,
    });
    expect(inputByteLength('{"a":1}')).toBe(7);
  });

  it("reports left parse errors with a positioned message", () => {
    const result = diffJson('{\n  "a": 1,\n  "b": 2,\n}\n', '{"a": 1}');
    expect(result).toEqual({
      status: "parse-error",
      side: "left",
      message: "Expected double-quoted property name",
      line: 4,
      column: 1,
    });
  });

  it("reports right parse errors with a positioned message", () => {
    const result = diffJson('{"a": 1}', '{"a": }');
    expect(result.status).toBe("parse-error");
    if (result.status !== "parse-error") return;
    expect(result.side).toBe("right");
    expect(result.line).toBe(1);
    expect(result.column).toBe(7);
    expect(result.message).toContain("Unexpected token");
  });

  it("validates the left side before the right side", () => {
    const result = diffJson("", '{"a": }');
    expect(result).toEqual({ status: "empty-input", side: "left" });
  });
});

describe("diffJson caps", () => {
  it("truncates at a small maxChanges override with a warning", () => {
    const result = diffJson(
      '{"a": 1, "b": 2, "c": 3}',
      '{"a": 9, "b": 9, "c": 9}',
      { maxChanges: 2 },
    );
    expect(result).toEqual({
      status: "success",
      changes: [
        { path: "$.a", kind: "changed", before: 1, after: 9 },
        { path: "$.b", kind: "changed", before: 2, after: 9 },
      ],
      counts: { added: 0, removed: 0, changed: 2, typeChanged: 0 },
      equal: false,
      truncated: true,
      warnings: ["Diff output was truncated at 2 changes."],
    });
  });

  it("does not truncate when the number of changes equals the cap", () => {
    const result = diffJson('{"a": 1}', '{"a": 2}', { maxChanges: 1 });
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.truncated).toBe(false);
    expect(result.warnings).toEqual([]);
    expect(result.changes).toHaveLength(1);
  });

  it("truncates at the default 5,000 changes with the exact warning", () => {
    const left: Record<string, number> = {};
    const right: Record<string, number> = {};
    for (let i = 0; i <= MAX_CHANGES; i += 1) {
      left["k" + i] = i;
      right["k" + i] = i + 1;
    }
    const result = diffJson(JSON.stringify(left), JSON.stringify(right));
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.changes).toHaveLength(MAX_CHANGES);
    expect(result.counts.changed).toBe(MAX_CHANGES);
    expect(result.truncated).toBe(true);
    expect(result.equal).toBe(false);
    expect(result.warnings).toEqual([
      "Diff output was truncated at 5,000 changes.",
    ]);
  });

  it("stops descending at the depth cap and warns", () => {
    const result = diffJson(
      '{"a": {"b": {"c": 1}}}',
      '{"a": {"b": {"c": 2}}}',
      { maxDepth: 2 },
    );
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.changes).toEqual([
      {
        path: "$.a.b",
        kind: "changed",
        before: { c: 1 },
        after: { c: 2 },
      },
    ]);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain("depth limit of 2");
  });

  it("reports equal subtrees at the depth cap as equal", () => {
    const result = diffJson(
      '{"a": {"b": 1}}',
      '{"a": {"b": 1}}',
      { maxDepth: 1 },
    );
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.changes).toEqual([]);
    expect(result.equal).toBe(true);
  });
});

describe("helpers", () => {
  it("maps offsets to one-based line and column", () => {
    expect(positionFromOffset("a\nb\nc", 0)).toEqual({ line: 1, column: 1 });
    expect(positionFromOffset("a\nb\nc", 2)).toEqual({ line: 2, column: 1 });
    expect(positionFromOffset("a\nb\nc", 4)).toEqual({ line: 3, column: 1 });
  });

  it("counts UTF-8 bytes", () => {
    expect(inputByteLength("abc")).toBe(3);
    expect(inputByteLength("\u00e9")).toBe(2);
  });

  it("parses valid JSON and reports positioned parse errors", () => {
    expect(parseJsonSide('{"a": 1}')).toEqual({ ok: true, value: { a: 1 } });
    const invalid = parseJsonSide('{\n  "a": 1,\n  "b": 2,\n}\n');
    expect(invalid).toEqual({
      ok: false,
      message: "Expected double-quoted property name",
      line: 4,
      column: 1,
    });
    const fallback = parseJsonSide('{"a": }');
    expect(fallback.ok).toBe(false);
    if (fallback.ok) return;
    expect(fallback.line).toBe(1);
    expect(fallback.column).toBe(7);
    expect(fallback.message).toContain("Unexpected token");
  });

  it("formats values for display", () => {
    expect(stringifyJsonValue({ a: 1, b: [true, null] })).toBe(
      '{"a":1,"b":[true,null]}',
    );
    expect(formatChangeValue(undefined)).toBe("(missing)");
    expect(formatChangeValue("x")).toBe('"x"');
    expect(formatChangeValue(null)).toBe("null");
  });
});