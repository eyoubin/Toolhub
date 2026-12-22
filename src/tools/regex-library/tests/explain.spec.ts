import { describe, expect, it } from "vitest";
import { explainRegex } from "../engine/index";
import type { ExplainResult } from "../engine/index";

function expectOk(result: ExplainResult) {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(`Expected ok result, received error: ${result.message}`);
  }
  return result;
}

describe("explainRegex tokens and stats", () => {
  it("explains anchors, escapes, quantifiers, and literals", () => {
    const pattern = "^\\d{3}-\\d{2}-\\d{4}$";
    const result = expectOk(explainRegex(pattern));
    const kinds = new Set(result.tokens.map((token) => token.kind));
    for (const kind of ["anchor", "quantifier", "escape", "literal"] as const) {
      expect(kinds.has(kind), `expected kind ${kind}`).toBe(true);
    }
    expect(result.tokens[0]).toMatchObject({ text: "^", kind: "anchor" });
    expect(result.tokens[result.tokens.length - 1]).toMatchObject({ text: "$", kind: "anchor" });
    expect(result.tokens.filter((token) => token.kind === "escape").map((token) => token.text)).toEqual([
      "\\d",
      "\\d",
      "\\d",
    ]);
    expect(
      result.tokens.filter((token) => token.kind === "quantifier").map((token) => token.text),
    ).toEqual(["{3}", "{2}", "{4}"]);
    expect(result.tokens.filter((token) => token.kind === "literal").map((token) => token.text)).toEqual([
      "-",
      "-",
    ]);
    expect(result.summary.startsWith("Matches:")).toBe(true);
    expect(result.warnings).toEqual([]);
    expect(result.stats).toMatchObject({
      groups: 0,
      charClasses: 0,
      quantifiers: 3,
      length: pattern.length,
    });
    expect(result.stats.tokens).toBe(result.tokens.length);
  });

  it("explains a named group and counts it", () => {
    const result = expectOk(explainRegex("(?<year>\\d{4})-\\d{2}"));
    const groupOpen = result.tokens.find((token) => token.kind === "group-open");
    expect(groupOpen).toBeDefined();
    expect(groupOpen?.text).toBe("(?<year>");
    expect(groupOpen?.explanation).toContain("year");
    expect(result.stats.groups).toBe(1);
  });

  it("explains a character class followed by a quantifier", () => {
    const result = expectOk(explainRegex("[a-z0-9_]+"));
    expect(result.tokens.map((token) => token.kind)).toEqual(["char-class", "quantifier"]);
    expect(result.tokens[0]).toMatchObject({ text: "[a-z0-9_]", kind: "char-class" });
    expect(result.tokens[1]).toMatchObject({ text: "+", kind: "quantifier" });
    expect(result.stats.charClasses).toBe(1);
    expect(result.stats.quantifiers).toBe(1);
  });

  it("explains alternation", () => {
    const result = expectOk(explainRegex("a|b"));
    expect(result.tokens.map((token) => token.kind)).toEqual(["literal", "alternation", "literal"]);
    const alternation = result.tokens.find((token) => token.kind === "alternation");
    expect(alternation).toMatchObject({ text: "|", kind: "alternation" });
    expect(result.tokens.map((token) => token.text)).toEqual(["a", "|", "b"]);
  });

  it("explains dot and lazy quantifier", () => {
    const result = expectOk(explainRegex(".*?"));
    expect(result.tokens).toHaveLength(2);
    expect(result.tokens[0]).toMatchObject({ text: ".", kind: "dot" });
    expect(result.tokens[1]).toMatchObject({ text: "*?", kind: "quantifier" });
    expect(result.tokens[1]?.explanation.toLowerCase()).toContain("lazy");
    expect(result.stats.quantifiers).toBe(1);
  });

  it("explains word-boundary escapes around a literal", () => {
    const result = expectOk(explainRegex("\\bword\\b"));
    expect(result.tokens.map((token) => token.kind)).toEqual(["escape", "literal", "escape"]);
    expect(result.tokens.map((token) => token.text)).toEqual(["\\b", "word", "\\b"]);
    expect(result.tokens[0]?.explanation).toContain("word boundary");
  });

  it("explains an escaped literal dot", () => {
    const result = expectOk(explainRegex("a\\.b"));
    expect(result.tokens.map((token) => token.kind)).toEqual(["literal", "escape", "literal"]);
    expect(result.tokens.map((token) => token.text)).toEqual(["a", "\\.", "b"]);
    expect(result.tokens[1]?.explanation).toContain("escaped literal");
    expect(result.tokens[1]?.explanation).toContain(".");
  });

  it("explains a non-capturing group with alternation and quantifier", () => {
    const result = expectOk(explainRegex("(?:foo|bar)+"));
    expect(result.tokens.map((token) => token.kind)).toEqual([
      "group-open",
      "literal",
      "alternation",
      "literal",
      "group-close",
      "quantifier",
    ]);
    expect(result.tokens[0]).toMatchObject({ text: "(?:", kind: "group-open" });
    expect(result.tokens[0]?.explanation).toContain("non-capturing");
    expect(result.tokens[2]).toMatchObject({ text: "|", kind: "alternation" });
    expect(result.tokens[4]).toMatchObject({ text: ")", kind: "group-close" });
    expect(result.tokens[5]).toMatchObject({ text: "+", kind: "quantifier" });
    expect(result.stats.groups).toBe(0);
    expect(result.stats.quantifiers).toBe(1);
  });

  it("explains a negative lookahead", () => {
    const result = expectOk(explainRegex("(?!x)"));
    const groupOpen = result.tokens.find((token) => token.kind === "group-open");
    expect(groupOpen).toBeDefined();
    expect(groupOpen?.text).toBe("(?!");
    expect(groupOpen?.explanation).toContain("negative lookahead");
    expect(result.stats.groups).toBe(0);
  });

  it("explains a Unicode property escape", () => {
    const result = expectOk(explainRegex("\\p{L}"));
    expect(result.tokens).toHaveLength(1);
    expect(result.tokens[0]).toMatchObject({ text: "\\p{L}", kind: "escape" });
    expect(result.tokens[0]?.explanation).toContain("Unicode property");
  });

  it("explains a numeric backreference", () => {
    const result = expectOk(explainRegex("\\1"));
    expect(result.tokens).toHaveLength(1);
    expect(result.tokens[0]).toMatchObject({ text: "\\1", kind: "backreference" });
    expect(result.tokens[0]?.explanation).toContain("group 1");
  });

  it("explains all six gimsuy flags", () => {
    const result = expectOk(explainRegex("a", "gimsuy"));
    expect(result.flagsExplained.map((entry) => entry.flag)).toEqual(["g", "i", "m", "s", "u", "y"]);
    expect(result.flagsExplained).toHaveLength(6);
    for (const entry of result.flagsExplained) {
      expect(entry.meaning.trim().length).toBeGreaterThan(0);
    }
    expect(result.flagsExplained.find((entry) => entry.flag === "g")?.meaning).toBe("global");
    expect(result.flagsExplained.find((entry) => entry.flag === "i")?.meaning).toBe("case-insensitive");
  });

  it("treats the empty pattern as a special case with zero stats", () => {
    const result = expectOk(explainRegex(""));
    expect(result.tokens).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.flagsExplained).toEqual([]);
    expect(result.summary.toLowerCase()).toContain("empty");
    expect(result.summary.startsWith("Matches:")).toBe(false);
    expect(result.stats).toEqual({
      tokens: 0,
      groups: 0,
      charClasses: 0,
      quantifiers: 0,
      length: 0,
    });
  });
});

describe("explainRegex errors", () => {
  it("rejects an unclosed group", () => {
    const result = explainRegex("(abc");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message.toLowerCase()).toContain("unclosed group");
      expect(result.index).toBe(0);
    }
  });

  it("rejects an unmatched closing parenthesis", () => {
    const result = explainRegex("abc)");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message.toLowerCase()).toContain("unmatched closing parenthesis");
      expect(result.index).toBe(3);
    }
  });

  it("rejects an unclosed character class", () => {
    const result = explainRegex("[a-z");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message.toLowerCase()).toContain("unclosed character class");
      expect(result.index).toBe(0);
    }
  });

  it("rejects a quantifier with nothing to repeat", () => {
    const result = explainRegex("*abc");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message.toLowerCase()).toContain("nothing to repeat");
      expect(result.index).toBe(0);
    }
  });

  it("rejects an invalid flag", () => {
    const result = explainRegex("abc", "xx");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message.toLowerCase()).toContain("flag");
      expect(result.index).toBe(0);
    }
  });

  it("rejects a duplicate flag", () => {
    const result = explainRegex("abc", "gg");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message.toLowerCase()).toContain("flag");
      expect(result.index).toBe(1);
    }
  });

  it("rejects patterns longer than 500 characters", () => {
    const result = explainRegex("a".repeat(501));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain("500");
      expect(result.index).toBe(500);
    }
  });
});

describe("explainRegex warnings", () => {
  it.each([
    ["(a+)+$", /nested quantifier/i],
    ["([a-z]+)*", /nested quantifier/i],
    ["(a|aa)+", /alternation/i],
    ["(.*){2,}", /nested quantifier/i],
    [".*.*", /repeated wildcard/i],
  ])("warns for %s", (pattern, matcher) => {
    const result = expectOk(explainRegex(pattern));
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.warnings.some((warning) => matcher.test(warning))).toBe(true);
  });

  it("emits no warnings for a safe anchored pattern", () => {
    const result = expectOk(explainRegex("^\\d{3}-\\d{2}-\\d{4}$"));
    expect(result.warnings).toEqual([]);
  });

  it("explains a nested-quantifier pattern synchronously and quickly", () => {
    const start = performance.now();
    const result = expectOk(explainRegex("(a+)+$"));
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(250);
    expect(result.warnings.some((warning) => /nested quantifier/i.test(warning))).toBe(true);
  });
});