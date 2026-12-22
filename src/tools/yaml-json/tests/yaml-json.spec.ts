import { describe, expect, it } from "vitest";
import { toolGuides } from "@/content/tool-guides";
import {
  MAX_ALIAS_COUNT,
  MAX_INPUT_BYTES,
  convert,
  convertJsonToYaml,
  convertYamlToJson,
  inputByteLength,
  positionFromOffset,
} from "../engine/convert";

const BASIC_YAML = "service: toolhub\nports:\n  - 3211\nenabled: true\n";
const BASIC_JSON =
  '{\n  "service": "toolhub",\n  "ports": [\n    3211\n  ],\n  "enabled": true\n}';
const GUIDE_INPUT =
  "service: toolhub\nports:\n  - 3211\nenabled: true\nlabel: yes\noctal: 0o17";
const GUIDE_OUTPUT =
  '{\n  "service": "toolhub",\n  "ports": [\n    3211\n  ],\n  "enabled": true,\n  "label": "yes",\n  "octal": 15\n}';

describe("yaml to json", () => {
  it("converts a basic YAML mapping to exact two-space JSON", async () => {
    const result = await convertYamlToJson(BASIC_YAML);
    expect(result).toEqual({
      status: "success",
      direction: "yaml-to-json",
      output: BASIC_JSON,
      documentCount: 1,
      documentIndex: 0,
      warnings: [],
    });
  });

  it("resolves anchors and aliases", async () => {
    const input =
      "name: &name ToolHub\nalias: *name\nlist: &list [1, 2]\ncopy: *list\n";
    const result = await convertYamlToJson(input);
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.output).toBe(
      '{\n  "name": "ToolHub",\n  "alias": "ToolHub",\n  "list": [\n    1,\n    2\n  ],\n  "copy": [\n    1,\n    2\n  ]\n}',
    );
    expect(result.warnings).toEqual([]);
  });

  it("applies YAML 1.2 core scalar typing", async () => {
    const input =
      "yes: yes\nno: no\non: on\noff: off\nflag: true\noctal: 0o17\ntimestamp: 2024-01-02T03:04:05Z\n";
    const result = await convertYamlToJson(input);
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(JSON.parse(result.output)).toEqual({
      yes: "yes",
      no: "no",
      on: "on",
      off: "off",
      flag: true,
      octal: 15,
      timestamp: "2024-01-02T03:04:05Z",
    });
  });

  it("does not apply merge keys under the YAML 1.2 core schema", async () => {
    const input =
      "base: &base\n  a: 1\nderived:\n  <<: *base\n  b: 2\n";
    const result = await convertYamlToJson(input);
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(JSON.parse(result.output)).toEqual({
      base: { a: 1 },
      derived: { "<<": { a: 1 }, b: 2 },
    });
  });

  it("returns multiple-documents until an explicit index is provided", async () => {
    const input = "a: 1\n---\nb: 2\n---\nc: 3\n";
    const first = await convertYamlToJson(input);
    expect(first).toEqual({ status: "multiple-documents", documentCount: 3 });

    const selected = await convertYamlToJson(input, { documentIndex: 1 });
    expect(selected).toEqual({
      status: "success",
      direction: "yaml-to-json",
      output: '{\n  "b": 2\n}',
      documentCount: 3,
      documentIndex: 1,
      warnings: ["YAML contains 3 documents; converted document 2 of 3."],
    });
  });

  it("treats an empty document as JSON null when selected explicitly", async () => {
    const input = "---\n---\na: 1\n";
    const first = await convertYamlToJson(input);
    expect(first).toEqual({ status: "multiple-documents", documentCount: 2 });
    const selected = await convertYamlToJson(input, { documentIndex: 0 });
    expect(selected.status).toBe("success");
    if (selected.status !== "success") return;
    expect(selected.output).toBe("null");
  });

  it("rejects an out-of-range document index", async () => {
    const result = await convertYamlToJson("a: 1\n---\nb: 2\n", {
      documentIndex: 5,
    });
    expect(result.status).toBe("parse-error");
    if (result.status !== "parse-error") return;
    expect(result.message).toContain("out of range");
    expect(result.line).toBeNull();
    expect(result.column).toBeNull();
  });

  it("reports invalid YAML with a one-based line, column, and range", async () => {
    const result = await convertYamlToJson("a: 1\nb: [1, 2\n");
    expect(result.status).toBe("parse-error");
    if (result.status !== "parse-error") return;
    expect(result.direction).toBe("yaml-to-json");
    expect(result.message).toBe(
      "Flow sequence in block collection must be sufficiently indented and end with a ]",
    );
    expect(result.line).toBe(3);
    expect(result.column).toBe(1);
    expect(result.range).toEqual({ start: 14, end: 15 });
  });

  it("converts scalar roots and sequences", async () => {
    const scalar = await convertYamlToJson("hello\n");
    expect(scalar.status).toBe("success");
    if (scalar.status === "success") expect(scalar.output).toBe('"hello"');

    const number = await convertYamlToJson("42\n");
    expect(number.status).toBe("success");
    if (number.status === "success") expect(number.output).toBe("42");

    const empty = await convertYamlToJson("null\n");
    expect(empty.status).toBe("success");
    if (empty.status === "success") expect(empty.output).toBe("null");

    const sequence = await convertYamlToJson("- a\n- b\n");
    expect(sequence.status).toBe("success");
    if (sequence.status === "success") {
      expect(sequence.output).toBe('[\n  "a",\n  "b"\n]');
    }
  });

  it("returns empty-input for blank and comment-only YAML", async () => {
    expect(await convertYamlToJson("")).toEqual({ status: "empty-input" });
    expect(await convertYamlToJson("   \n\t")).toEqual({ status: "empty-input" });
    expect(await convertYamlToJson("# just a comment\n")).toEqual({
      status: "empty-input",
    });
  });

  it("rejects input over the byte limit", async () => {
    const override = await convertYamlToJson("abc", { maxBytes: 2 });
    expect(override).toEqual({ status: "too-large", byteLength: 3, maxBytes: 2 });

    const big = "a: " + "x".repeat(MAX_INPUT_BYTES);
    expect(inputByteLength(big)).toBeGreaterThan(MAX_INPUT_BYTES);
    const result = await convertYamlToJson(big);
    expect(result).toEqual({
      status: "too-large",
      byteLength: inputByteLength(big),
      maxBytes: MAX_INPUT_BYTES,
    });
  });

  it("stops alias expansion bombs with a typed alias-limit result", async () => {
    const bomb =
      "a: &a [1, 2]\nb: &b [*a, *a]\nc: &c [*b, *b]\nd: &d [*c, *c]\n";
    const result = await convertYamlToJson(bomb, { maxAliasCount: 2 });
    expect(result).toEqual({
      status: "alias-limit",
      direction: "yaml-to-json",
      maxAliasCount: 2,
      documentIndex: 0,
    });
    expect(MAX_ALIAS_COUNT).toBe(100);
  });

  it("rejects circular alias references with a clear parse error", async () => {
    const result = await convertYamlToJson("a: &a [*a]\n");
    expect(result.status).toBe("parse-error");
    if (result.status !== "parse-error") return;
    expect(result.message).toContain("circular");
  });

  it("warns and writes null for non-finite numbers", async () => {
    const result = await convertYamlToJson(
      "a: .inf\nb: -.inf\nc: .nan\nd: 3\n",
    );
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.output).toBe(
      '{\n  "a": null,\n  "b": null,\n  "c": null,\n  "d": 3\n}',
    );
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain("3 non-finite numbers");
    expect(result.warnings[0]).toContain("null");

    const single = await convertYamlToJson("value: .inf\n");
    expect(single.status).toBe("success");
    if (single.status !== "success") return;
    expect(single.output).toBe('{\n  "value": null\n}');
    expect(single.warnings[0]).toContain("1 non-finite number ");
  });
});

describe("json to yaml", () => {
  it("converts a JSON object to exact YAML output", async () => {
    const result = await convertJsonToYaml(
      '{"name":"ToolHub","ports":[3211],"enabled":true}',
    );
    expect(result).toEqual({
      status: "success",
      direction: "json-to-yaml",
      output: "name: ToolHub\nports:\n  - 3211\nenabled: true\n",
      documentCount: 1,
      documentIndex: null,
      warnings: [],
    });
  });

  it("preserves JSON key order and nested structure", async () => {
    const result = await convertJsonToYaml(
      '{"b":1,"a":2,"nested":{"list":["x","y"],"empty":null}}',
    );
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.output).toBe(
      "b: 1\na: 2\nnested:\n  list:\n    - x\n    - y\n  empty: null\n",
    );
  });

  it("converts scalar and array roots", async () => {
    const cases: readonly (readonly [string, string])[] = [
      ['"hello"', "hello\n"],
      ["42", "42\n"],
      ["true", "true\n"],
      ["null", "null\n"],
      ['[1,"two",false]', "- 1\n- two\n- false\n"],
    ];
    for (const [input, expected] of cases) {
      const result = await convertJsonToYaml(input);
      expect(result.status).toBe("success");
      if (result.status === "success") {
        expect(result.output).toBe(expected);
      }
    }
  });

  it("warns when JSON numbers overflow to non-finite YAML literals", async () => {
    const result = await convertJsonToYaml('{"huge": 1e400}');
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.output).toContain(".inf");
    expect(result.warnings).toContain(
      "One or more JSON numbers are outside the finite range and were written as .inf or -.inf YAML literals.",
    );

    const finite = await convertJsonToYaml(
      '{"value": 1.5e10, "list": [0, -2]}',
    );
    expect(finite.status).toBe("success");
    if (finite.status !== "success") return;
    expect(finite.warnings).toEqual([]);
  });
  it("reports invalid JSON with a one-based line and column", async () => {
    const result = await convertJsonToYaml('{\n  "a": 1,\n  "b": 2,\n}\n');
    expect(result.status).toBe("parse-error");
    if (result.status !== "parse-error") return;
    expect(result.direction).toBe("json-to-yaml");
    expect(result.message).toBe("Expected double-quoted property name");
    expect(result.line).toBe(4);
    expect(result.column).toBe(1);
    expect(result.range).toEqual({ start: 22, end: 22 });
  });

  it("derives a position for JSON.parse errors that omit one", async () => {
    const result = await convertJsonToYaml('{"a": }');
    expect(result.status).toBe("parse-error");
    if (result.status !== "parse-error") return;
    expect(result.line).toBe(1);
    expect(result.column).toBe(7);
    expect(result.message).toContain("Unexpected token");
  });

  it("rejects comments and trailing commas with positioned errors", async () => {
    const comment = await convertJsonToYaml(
      '{\n  "a": 1 // note\n}\n',
    );
    expect(comment.status).toBe("parse-error");
    if (comment.status === "parse-error") {
      expect(comment.line).not.toBeNull();
      expect(comment.column).not.toBeNull();
    }

    const trailing = await convertJsonToYaml("[1, 2,]");
    expect(trailing.status).toBe("parse-error");
    if (trailing.status === "parse-error") {
      expect(trailing.line).toBe(1);
      expect(trailing.column).toBe(7);
    }
  });

  it("returns empty-input for blank JSON", async () => {
    expect(await convertJsonToYaml("")).toEqual({ status: "empty-input" });
    expect(await convertJsonToYaml("  \n")).toEqual({ status: "empty-input" });
  });

  it("rejects input over the byte limit", async () => {
    expect(await convertJsonToYaml('{"a":1}', { maxBytes: 3 })).toEqual({
      status: "too-large",
      byteLength: 7,
      maxBytes: 3,
    });
  });
});

describe("shared helpers", () => {
  it("maps offsets to one-based line and column", () => {
    expect(positionFromOffset("a\nb\nc", 0)).toEqual({ line: 1, column: 1 });
    expect(positionFromOffset("a\nb\nc", 2)).toEqual({ line: 2, column: 1 });
    expect(positionFromOffset("a\nb\nc", 4)).toEqual({ line: 3, column: 1 });
  });

  it("dispatches through the unified convert helper", async () => {
    const result = await convert('{"a":1}', "json-to-yaml");
    expect(result.status).toBe("success");
    if (result.status === "success") {
      expect(result.output).toBe("a: 1\n");
    }
  });

  it("produces the exact worked example quoted by the guide", async () => {
    const example = toolGuides["yaml-json"].example;
    expect(example).toBeDefined();
    if (!example) return;
    expect(example.input).toBe(GUIDE_INPUT);
    expect(example.output).toBe(GUIDE_OUTPUT);
    const result = await convertYamlToJson(example.input);
    expect(result.status).toBe("success");
    if (result.status === "success") {
      expect(result.output).toBe(example.output);
    }
  });
});
