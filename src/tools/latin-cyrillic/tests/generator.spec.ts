import { describe, expect, it } from "vitest";
import { generateTestText, GeneratorSafetyError } from "../engine/generator";

describe("Homoglyph Robustness Generator", () => {
  it("injects the requested ratio", () => {
    const text = "network security test";
    // Strict-swappable letters: e,o (network), e,c,y (security), e (test) = 6
    const result = generateTestText(text, { ratio: 1, scope: "strict" });
    expect(result.eligible).toBe(6);
    expect(result.injected).toBe(result.eligible);
    expect(result.output).not.toBe(text);
  });
  it("at ratio 0 nothing changes", () => {
    const result = generateTestText("network", { ratio: 0, scope: "strict" });
    expect(result.injected).toBe(0);
    expect(result.output).toBe("network");
  });
  it("respects the strict/extended scope", () => {
    const extended = generateTestText("sij sij", { ratio: 1, scope: "extended" });
    expect(extended.injected).toBe(6);
  });
  it("keeps case when swapping (E→Е, e→е)", () => {
    // "E E e": indices 0 and 2 are uppercase, index 4 is lowercase.
    const result = generateTestText("E E e", { ratio: 1, scope: "strict" });
    expect(result.output.codePointAt(0)).toBe(0x415); // Е
    expect(result.output.codePointAt(2)).toBe(0x415); // Е
    expect(result.output.codePointAt(4)).toBe(0x435); // е
  });
  it("refuses URLs", () => {
    expect(() =>
      generateTestText("visit https://example.com", { ratio: 0.5, scope: "strict" }),
    ).toThrow(GeneratorSafetyError);
  });
  it("refuses bare domains", () => {
    expect(() =>
      generateTestText("paypaI.com refund", { ratio: 0.5, scope: "strict" }),
    ).toThrow(GeneratorSafetyError);
  });
  it("refuses known brand names", () => {
    try {
      generateTestText("cheap paypal offer", { ratio: 0.5, scope: "strict" });
      expect.unreachable("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(GeneratorSafetyError);
      expect((error as GeneratorSafetyError).findings.join(" ")).toContain("brand");
    }
  });
  it("clean text passes", () => {
    const result = generateTestText("ordinary sentence without targets", {
      ratio: 0.5,
      scope: "strict",
    });
    expect(result.injected).toBeGreaterThan(0);
  });
});
