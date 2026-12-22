import { describe, expect, it } from "vitest";
import {
  createRangePredicate,
  findProtectedRanges,
  intersectsProtected,
} from "./protected-tokens";
import { maskProtectedTokens } from "../tools/html-translate/server/translate";

describe("Protected token patterns", () => {
  it("protects [square bracket] placeholders", () => {
    const ranges = findProtectedRanges("Hello [username], your [zip_code] is here");
    expect(ranges).toHaveLength(2);
    expect(ranges[0]).toEqual({ start: 6, end: 16 });
  });
  it("protects {a,x} and {n,x-y} random macros", () => {
    const ranges = findProtectedRanges("id {a,12} pin {n,4-9} end");
    expect(ranges).toHaveLength(2);
    expect(ranges[0]).toEqual({ start: 3, end: 9 });
  });
  it("protects (Aa,8) fixed macros by exact shape", () => {
    const ranges = findProtectedRanges("boundary (Aa,22) done");
    expect(ranges).toHaveLength(1);
  });
  it("does NOT protect ordinary parenthesized prose", () => {
    const ranges = findProtectedRanges("this is (just a normal note) here");
    expect(ranges).toHaveLength(0);
  });
  it("protects nested brackets inside quotes independently", () => {
    const ranges = findProtectedRanges('[from] ("[from_name]" <[from_email]>)');
    expect(ranges).toHaveLength(3);
  });
});

describe("Range predicates", () => {
  const text = "keep [token] safe";
  const ranges = findProtectedRanges(text);
  it("predicate marks characters inside the range", () => {
    const isProtected = createRangePredicate(ranges);
    expect(isProtected(5)).toBe(false); // 'k' of keep
    expect(isProtected(6)).toBe(true); // '['
    expect(isProtected(11)).toBe(true); // 'n' inside token
    expect(isProtected(12)).toBe(false); // ']' excluded end
  });
  it("intersectsProtected works per word", () => {
    expect(intersectsProtected(ranges, 6, 12)).toBe(true);
    expect(intersectsProtected(ranges, 0, 4)).toBe(false);
  });
});

describe("MT masking round-trip", () => {
  it("masks tokens and restores them verbatim after translation", () => {
    const segment = "Beste [username], code {a,10} en boundary (Aa,22).";
    const { masked, hasLetters, restore } = maskProtectedTokens(segment);
    expect(hasLetters).toBe(true);
    expect(masked).not.toContain("[username]");
    expect(masked).not.toContain("{a,10}");
    // Simulate the provider altering surrounding words only.
    const fakeTranslation = masked.replace("Beste", "Dear").replace("en", "and").replace("boundary", "boundary");
    const restored = restore(fakeTranslation);
    expect(restored).toContain("[username]");
    expect(restored).toContain("{a,10}");
    expect(restored).toContain("(Aa,22)");
    expect(restored.startsWith("Dear ")).toBe(true);
  });
  it("reports no letters for pure-placeholder segments", () => {
    const { hasLetters, masked } = maskProtectedTokens("[username] {a,5}");
    expect(hasLetters).toBe(false);
    expect(masked).toContain("\uE000");
  });
  it("passes plain text through untouched", () => {
    const { masked, restore } = maskProtectedTokens("plain text only");
    expect(masked).toBe("plain text only");
    expect(restore("translated text")).toBe("translated text");
  });
});
