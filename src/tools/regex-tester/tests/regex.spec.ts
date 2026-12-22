import { describe, expect, it } from "vitest";
import { MAX_MATCHES, compile, findMatches, highlightSegments, replaceText } from "../engine/regex";

describe("compile", () => {
  it("rejects unknown and repeated flags", () => {
    expect(compile("a", "x").ok).toBe(false);
    expect(compile("a", "gg").ok).toBe(false);
    expect(compile("a", "gim").ok).toBe(true);
  });

  it("reports invalid patterns instead of throwing", () => {
    const result = compile("(", "");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/Invalid regular expression/);
  });
});

describe("findMatches", () => {
  it("finds every match and records optional groups as undefined", () => {
    const result = findMatches("a(b)?", "", "ab a");
    expect(result).toMatchObject({ ok: true, count: 2, truncated: false });
    if (result.ok) {
      expect(result.matches[0]).toEqual({ index: 0, text: "ab", groups: ["b"], named: {} });
      expect(result.matches[1]).toEqual({ index: 3, text: "a", groups: [undefined], named: {} });
    }
  });

  it("collects named groups", () => {
    const result = findMatches("(?<year>\\d{4})", "", "in 2024");
    expect(result.ok && result.matches[0]?.named).toEqual({ year: "2024" });
  });

  it("honours the i, m, s and u flags", () => {
    expect(findMatches("abc", "", "ABC")).toMatchObject({ count: 0 });
    expect(findMatches("abc", "i", "ABC")).toMatchObject({ count: 1 });
    expect(findMatches("^x", "", "x\nx")).toMatchObject({ count: 1 });
    expect(findMatches("^x", "m", "x\nx")).toMatchObject({ count: 2 });
    expect(findMatches("a.b", "", "a\nb")).toMatchObject({ count: 0 });
    expect(findMatches("a.b", "s", "a\nb")).toMatchObject({ count: 1 });
    expect(findMatches("\\p{L}+", "u", "héllo 1")).toMatchObject({ count: 1 });
  });

  it("returns no matches for an empty pattern", () => {
    expect(findMatches("", "g", "anything")).toEqual({ ok: true, matches: [], count: 0, truncated: false });
  });

  it("caps the stored matches but keeps the true count", () => {
    const result = findMatches("a", "", "a".repeat(MAX_MATCHES + 100));
    expect(result).toMatchObject({ ok: true, count: MAX_MATCHES + 100, truncated: true });
    if (result.ok) expect(result.matches).toHaveLength(MAX_MATCHES);
  });

  it("surfaces pattern errors", () => {
    expect(findMatches("(", "", "x").ok).toBe(false);
  });
});

describe("replaceText", () => {
  it("replaces all matches with g and only the first without it", () => {
    expect(replaceText("(\\w+)@(\\w+)", "g", "x@y z@w", "$2@$1")).toEqual({ ok: true, output: "y@x w@z" });
    expect(replaceText("(\\w+)@(\\w+)", "", "x@y z@w", "$2@$1")).toEqual({ ok: true, output: "y@x z@w" });
  });

  it("leaves text unchanged for an empty pattern", () => {
    expect(replaceText("", "g", "keep me", "X")).toEqual({ ok: true, output: "keep me" });
  });
});

describe("highlightSegments", () => {
  it("alternates plain and matched runs", () => {
    const result = findMatches("\\d+", "g", "a1b22");
    if (!result.ok) throw new Error("expected a valid pattern");
    expect(highlightSegments("a1b22", result.matches)).toEqual([
      { text: "a", hit: false },
      { text: "1", hit: true },
      { text: "b", hit: false },
      { text: "22", hit: true },
    ]);
  });

  it("returns the whole text as plain when nothing matches", () => {
    expect(highlightSegments("nothing", [])).toEqual([{ text: "nothing", hit: false }]);
  });
});
