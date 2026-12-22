import { describe, expect, it } from "vitest";
import {
  XPATH_MATCH_LIMIT,
  evaluateXPath,
  formatXml,
  minifyXml,
  validateXml,
} from "../engine";

function formatted(text: string, indent: "2" | "4"): string {
  const result = formatXml(text, { mode: "format", indent });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("expected formatted output");
  return result.output;
}

function matchesOf(xml: string, expression: string) {
  const result = evaluateXPath(xml, expression);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error);
  return result.evaluation;
}

describe("formatXml", () => {
  it("indents nested elements with two spaces", () => {
    expect(formatted("<root><a><b/></a><c/></root>", "2")).toBe(
      "<root>\n  <a>\n    <b/>\n  </a>\n  <c/>\n</root>",
    );
  });

  it("indents nested elements with four spaces", () => {
    expect(formatted("<root><a><b/></a><c/></root>", "4")).toBe(
      "<root>\n    <a>\n        <b/>\n    </a>\n    <c/>\n</root>",
    );
  });

  it("preserves mixed content without reindenting it", () => {
    const input = "<p>Hello <b>bold</b> and <i>italic</i>.</p>";
    expect(formatted(input, "2")).toBe(input);
    expect(formatted(input, "4")).toBe(input);
  });

  it("keeps comments on their own indented line", () => {
    expect(formatted("<root><a/><!--note--></root>", "2")).toBe(
      "<root>\n  <a/>\n  <!--note-->\n</root>",
    );
  });

  it("keeps CDATA sections verbatim", () => {
    expect(formatted("<root><![CDATA[a < b & c]]></root>", "2")).toBe(
      "<root><![CDATA[a < b & c]]></root>",
    );
  });

  it("keeps processing instructions on their own indented line", () => {
    expect(formatted("<root><?target value?><a/></root>", "2")).toBe(
      "<root>\n  <?target value?>\n  <a/>\n</root>",
    );
  });
});

describe("minifyXml", () => {
  it("removes formatting whitespace between elements", () => {
    const input = "<root>\n  <item>one</item>\n  <item>two</item>\n</root>";
    expect(minifyXml(input)).toEqual({
      ok: true,
      output: "<root><item>one</item><item>two</item></root>",
    });
  });

  it("preserves mixed content while collapsing element whitespace", () => {
    const input = "<root>\n  <p>Hello <b>bold</b> world</p>\n</root>";
    expect(minifyXml(input)).toEqual({
      ok: true,
      output: "<root><p>Hello <b>bold</b> world</p></root>",
    });
  });
});

describe("validateXml", () => {
  it("accepts well formed XML", () => {
    const result = validateXml("<root><item id=\"1\">value</item></root>");
    expect(result.ok).toBe(true);
  });

  it("reports an issue for malformed XML", () => {
    const result = validateXml("<root><item></root>");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.length).toBeGreaterThan(0);
      expect(result.issues[0]?.message.length).toBeGreaterThan(0);
    }
  });

  it("rejects DTD and entity declarations", () => {
    const result = validateXml("<!DOCTYPE note [<!ENTITY x \"y\">]><note>&x;</note>");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues[0]?.message).toMatch(/DTD and entity/i);
    }
  });

  it("rejects a standalone DOCTYPE declaration", () => {
    const result = validateXml("<!DOCTYPE note><note/>");
    expect(result.ok).toBe(false);
  });
});

describe("evaluateXPath node results", () => {
  const xml =
    "<root><item id=\"a\">Hello</item><!--note--><![CDATA[raw <data>]]><?target value?></root>";

  it("resolves prefixed namespaces", () => {
    const namespaced =
      "<root xmlns:ns=\"urn:demo\"><ns:item id=\"1\">A</ns:item><ns:item id=\"2\">B</ns:item></root>";
    const evaluation = matchesOf(namespaced, "//ns:item");
    expect(evaluation.count).toBe(2);
    expect(evaluation.total).toBe(2);
    expect(evaluation.matches.map((match) => match.name)).toEqual(["ns:item", "ns:item"]);
    expect(evaluation.matches.map((match) => match.value)).toEqual(["A", "B"]);
    expect(matchesOf(namespaced, "//item").total).toBe(0);
  });

  it("returns element matches", () => {
    const evaluation = matchesOf(xml, "//item");
    expect(evaluation.matches).toHaveLength(1);
    expect(evaluation.matches[0]).toMatchObject({ kind: "element", name: "item", value: "Hello" });
  });

  it("returns attribute matches", () => {
    const evaluation = matchesOf(xml, "//item/@id");
    expect(evaluation.matches[0]).toMatchObject({ kind: "attribute", name: "id", value: "a" });
    expect(evaluation.matches[0]?.path).toContain("@id");
  });

  it("returns text matches", () => {
    const evaluation = matchesOf(xml, "//item/text()");
    expect(evaluation.matches[0]).toMatchObject({ kind: "text", value: "Hello" });
  });

  it("returns comment matches", () => {
    const evaluation = matchesOf(xml, "//comment()");
    expect(evaluation.matches[0]).toMatchObject({ kind: "comment", value: "note" });
  });

  it("returns CDATA matches", () => {
    const evaluation = matchesOf(xml, "//root/text()");
    expect(evaluation.matches[0]).toMatchObject({ kind: "cdata", value: "raw <data>" });
  });

  it("returns processing instruction matches", () => {
    const evaluation = matchesOf(xml, "//processing-instruction()");
    expect(evaluation.matches[0]).toMatchObject({
      kind: "processing-instruction",
      name: "target",
      value: "value",
    });
  });

  it("returns string primitives", () => {
    const evaluation = matchesOf(xml, "string(//item/@id)");
    expect(evaluation.matches[0]).toMatchObject({ kind: "string", name: "result", value: "a" });
    expect(evaluation.primitive).toEqual({ kind: "string", value: "a" });
  });

  it("returns number primitives", () => {
    const evaluation = matchesOf(xml, "count(//item)");
    expect(evaluation.matches[0]).toMatchObject({ kind: "number", name: "result", value: "1" });
    expect(evaluation.primitive).toEqual({ kind: "number", value: "1" });
  });

  it("returns boolean primitives", () => {
    const evaluation = matchesOf(xml, "boolean(//item)");
    expect(evaluation.matches[0]).toMatchObject({ kind: "boolean", name: "result", value: "true" });
    expect(evaluation.primitive).toEqual({ kind: "boolean", value: "true" });
  });
});

describe("evaluateXPath errors and limits", () => {
  const xml = "<root><item>value</item></root>";

  it("asks for an expression when blank", () => {
    expect(evaluateXPath(xml, "   ")).toEqual({
      ok: false,
      error: "Enter an XPath 1.0 expression.",
    });
  });

  it("reports an invalid XPath expression", () => {
    const result = evaluateXPath(xml, "//item[");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
  });

  it("caps displayed matches at 200 while reporting the honest total", () => {
    const many =
      "<root>" +
      Array.from({ length: 205 }, (_, index) => `<item id="${index}"/>`).join("") +
      "</root>";
    const evaluation = matchesOf(many, "//item");
    expect(XPATH_MATCH_LIMIT).toBe(200);
    expect(evaluation.matches).toHaveLength(200);
    expect(evaluation.count).toBe(200);
    expect(evaluation.total).toBe(205);
    expect(evaluation.truncated).toBe(true);
  });
});
