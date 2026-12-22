import { describe, expect, it } from "vitest";
import {
  countCombinations,
  generateUnique,
  parseSpintax,
} from "../engine/spintax";

describe("parseSpintax", () => {
  it("parses simple and nested groups", () => {
    const parsed = parseSpintax("{Hello|Hi} world and {good|great} day");
    expect(parsed.ok).toBe(true);
    expect(parsed.isSpintax).toBe(true);
    expect(parsed.spinCount).toBe(2);
    expect(parsed.combinations).toBe(4);
  });
  it("counts nested combinations multiplicatively", () => {
    const parsed = parseSpintax("{a|b{1|2|3}}");
    expect(parsed.spinCount).toBe(2);
    expect(parsed.combinations).toBe(4); // a, b1, b2, b3
  });
  it("treats braces without a pipe as literal text (macro safety)", () => {
    const parsed = parseSpintax("user {a,12} and (Aa,22) stay intact");
    expect(parsed.isSpintax).toBe(false);
    expect(parsed.ok).toBe(true);
    expect(parsed.combinations).toBe(1); // single fixed output
  });
  it("keeps [tokens] verbatim inside branches", () => {
    const parsed = generateUnique("{Hi [username]|Hello [username]} (Aa,22)", 2, 7);
    expect(parsed.versions).toHaveLength(2);
    for (const version of parsed.versions) {
      expect(version).toContain("[username]");
      expect(version).toContain("(Aa,22)");
    }
  });
  it("reports unclosed groups with position", () => {
    const parsed = parseSpintax("hello {a|b world");
    expect(parsed.ok).toBe(false);
    expect(parsed.errors[0]?.message).toContain("never closed");
    expect(parsed.errors[0]?.position).toBe(6);
  });
  it("reports stray closing braces", () => {
    const parsed = parseSpintax("hello} world");
    expect(parsed.ok).toBe(false);
    expect(parsed.errors[0]?.message).toContain("without a matching");
  });
  it("reports empty options", () => {
    const parsed = parseSpintax("{a||b} x");
    expect(parsed.ok).toBe(false);
    expect(parsed.errors[0]?.message).toContain("empty option");
  });
  it("deep nesting survives", () => {
    const parsed = parseSpintax("{a{b{c|d}|e}|f}");
    expect(parsed.ok).toBe(true);
    expect(parsed.combinations).toBe(4); // a·b·c, a·b·d, a·e, f
  });
});

describe("countCombinations", () => {
  it("multiplies across sibling groups", () => {
    expect(countCombinations(parseSpintax("{a|b}{1|2}").tree as [])).toBe(4);
  });
  it("handles zero-spin trees", () => {
    expect(countCombinations(parseSpintax("plain").tree as [])).toBe(1);
  });
});

describe("generateUnique", () => {
  it("generates the exact number of unique versions", () => {
    const result = generateUnique("{red|green|blue} {car|bike}", 6, 42);
    expect(result.versions).toHaveLength(6);
    expect(new Set(result.versions).size).toBe(6);
    expect(result.clampedTo).toBeNull();
  });
  it("clamps to the combination count", () => {
    const result = generateUnique("{on|off}", 20, 1);
    expect(result.versions).toHaveLength(2);
    expect(result.clampedTo).toBe(2);
  });
  it("same seed gives same versions", () => {
    const a = generateUnique("{x|y|z}-{1|2|3}", 5, 99);
    const b = generateUnique("{x|y|z}-{1|2|3}", 5, 99);
    expect(a.versions).toEqual(b.versions);
  });
  it("returns errors for invalid spintax", () => {
    const result = generateUnique("{oops", 3, 1);
    expect(result.versions).toHaveLength(0);
    expect(result.errors).toHaveLength(1);
  });
});
