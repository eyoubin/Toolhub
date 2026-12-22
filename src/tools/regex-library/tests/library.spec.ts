import { describe, expect, it } from "vitest";
import { PATTERNS, categories, listPatterns, testPattern } from "../engine/index";
import type { TestPatternResult } from "../engine/index";

function expectSuccess(result: TestPatternResult) {
  expect(result.state).toBe("success");
  if (result.state !== "success") {
    throw new Error(`Expected success, received ${result.state}`);
  }
  return result;
}

describe("PATTERNS integrity", () => {
  it("has at least 20 entries with unique ids", () => {
    expect(PATTERNS.length).toBeGreaterThanOrEqual(20);
    const ids = PATTERNS.map((pattern) => pattern.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has non-empty categories", () => {
    const list = categories();
    expect(list.length).toBeGreaterThan(0);
    for (const pattern of PATTERNS) {
      expect(pattern.category.trim().length).toBeGreaterThan(0);
      expect(list).toContain(pattern.category);
    }
  });

  it("provides string and array fields for every entry", () => {
    for (const pattern of PATTERNS) {
      for (const key of ["id", "name", "category", "pattern", "flags", "description", "caveats"] as const) {
        expect(typeof pattern[key], `${pattern.id}.${key}`).toBe("string");
      }
      for (const key of ["id", "name", "category", "pattern", "description", "caveats"] as const) {
        expect(pattern[key].trim().length, `${pattern.id}.${key}`).toBeGreaterThan(0);
      }
      expect(Array.isArray(pattern.matches), `${pattern.id}.matches`).toBe(true);
      expect(Array.isArray(pattern.nonMatches), `${pattern.id}.nonMatches`).toBe(true);
      expect(pattern.matches.length, `${pattern.id}.matches`).toBeGreaterThan(0);
      expect(pattern.nonMatches.length, `${pattern.id}.nonMatches`).toBeGreaterThan(0);
      for (const sample of [...pattern.matches, ...pattern.nonMatches]) {
        expect(typeof sample, `${pattern.id} sample`).toBe("string");
      }
    }
  });

  it("compiles every pattern with its flags", () => {
    for (const pattern of PATTERNS) {
      expect(
        () => new RegExp(pattern.pattern, pattern.flags),
        `${pattern.id} should compile`,
      ).not.toThrow();
    }
  });
});

describe("testPattern", () => {
  it("matches every documented matches sample in full", () => {
    for (const pattern of PATTERNS) {
      for (const sample of pattern.matches) {
        const result = testPattern(pattern.id, sample);
        expect(result.state, `${pattern.id}: ${sample}`).toBe("success");
        if (result.state !== "success") continue;
        expect(result.matches.length, `${pattern.id}: ${sample}`).toBeGreaterThanOrEqual(1);
        expect(result.total, `${pattern.id}: ${sample}`).toBeGreaterThanOrEqual(1);
        expect(
          result.matches.map((match) => match.value),
          `${pattern.id}: ${sample}`,
        ).toContain(sample);
      }
    }
  });

  it("returns zero matches for every documented nonMatches sample", () => {
    for (const pattern of PATTERNS) {
      for (const sample of pattern.nonMatches) {
        const result = testPattern(pattern.id, sample);
        expect(result.state, `${pattern.id}: ${sample}`).toBe("success");
        if (result.state !== "success") continue;
        expect(result.total, `${pattern.id}: ${sample}`).toBe(0);
        expect(result.matches, `${pattern.id}: ${sample}`).toEqual([]);
        expect(result.truncated, `${pattern.id}: ${sample}`).toBe(false);
        expect(result.warnings, `${pattern.id}: ${sample}`).toEqual([]);
      }
    }
  });

  it("filters listPatterns by category", () => {
    const category = "Text";
    const results = listPatterns({ category });
    const expectedIds = PATTERNS.filter((pattern) => pattern.category === category).map(
      (pattern) => pattern.id,
    );
    expect(expectedIds.length).toBeGreaterThan(0);
    expect(results.map((pattern) => pattern.id)).toEqual(expectedIds);
    expect(results.every((pattern) => pattern.category === category)).toBe(true);
    expect(results.length).toBeLessThan(PATTERNS.length);
  });

  it("filters listPatterns by query case-insensitively", () => {
    const query = "  HASHTAG  ";
    const normalized = query.trim().toLowerCase();
    const results = listPatterns({ query });
    expect(results.map((pattern) => pattern.id)).toContain("hashtag");
    expect(results.length).toBeLessThan(PATTERNS.length);
    for (const pattern of results) {
      const fields = [pattern.id, pattern.name, pattern.description, pattern.pattern, pattern.category];
      expect(
        fields.some((field) => field.toLowerCase().includes(normalized)),
        `${pattern.id} should match query`,
      ).toBe(true);
    }
  });

  it("truncates matches with an exact total and warning", () => {
    const text = "#one #two #three #four #five";
    const result = expectSuccess(testPattern("hashtag", text, { maxMatches: 2 }));
    expect(result.total).toBe(5);
    expect(result.matches).toHaveLength(2);
    expect(result.matches.map((match) => match.value)).toEqual(["#one", "#two"]);
    expect(result.truncated).toBe(true);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain("2");
    expect(result.warnings[0]).toContain("5");
  });

  it("does not mark non-truncated results as truncated", () => {
    const result = expectSuccess(testPattern("hashtag", "#one #two", { maxMatches: 10 }));
    expect(result.total).toBe(2);
    expect(result.matches).toHaveLength(2);
    expect(result.truncated).toBe(false);
    expect(result.warnings).toEqual([]);
  });

  it("returns unknown-pattern for an unknown id", () => {
    expect(testPattern("no-such-pattern", "anything")).toEqual({ state: "unknown-pattern" });
  });

  it("returns too-large when the input exceeds maxBytes", () => {
    const result = testPattern("hashtag", "#abc", { maxBytes: 2 });
    expect(result).toEqual({ state: "too-large", byteLength: 4, maxBytes: 2 });
  });

  it("reports indexes pointing at the start of each match", () => {
    const text = "mail ada@example.com and bob@example.org";
    const email = expectSuccess(testPattern("email-practical", text));
    expect(email.matches.length).toBe(2);
    for (const match of email.matches) {
      expect(match.index).toBeGreaterThanOrEqual(0);
      expect(text.slice(match.index, match.index + match.value.length)).toBe(match.value);
    }

    const hashtags = expectSuccess(testPattern("hashtag", "x #one y #two"));
    expect(hashtags.matches.map((match) => match.index)).toEqual([2, 9]);
    expect(hashtags.matches.map((match) => match.value)).toEqual(["#one", "#two"]);
  });

  it("returns an empty groups array for patterns without groups", () => {
    const result = expectSuccess(testPattern("hashtag", "#regex"));
    expect(result.matches[0]).toEqual({ value: "#regex", index: 0, groups: [] });
  });
});