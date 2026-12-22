import { describe, expect, it } from "vitest";
import {
  HOMOGLYPHS,
  swapTwins,
  twinOf,
} from "../engine/homoglyphs";

describe("Homoglyph table integrity", () => {
  it("every pair is a single character on both sides", () => {
    for (const pair of HOMOGLYPHS) {
      expect([...pair.latin]).toHaveLength(1);
      expect([...pair.cyrillic]).toHaveLength(1);
    }
  });
  it("strict set matches the specification exactly", () => {
    const strict = HOMOGLYPHS.filter((p) => p.scope === "strict");
    expect(strict).toHaveLength(18);
    expect(strict.map((p) => p.latin).sort()).toEqual(
      "A B C E H K M O P T X a c e o p x y".split(" ").sort(),
    );
    expect(strict.map((p) => p.cyrillic).sort()).toEqual(
      "А В С Е Н К М О Р Т Х а с е о р х у".split(" ").sort(),
    );
  });
  it("extended set adds i/j/s", () => {
    const extended = HOMOGLYPHS.filter((p) => p.scope === "extended");
    expect(extended.map((p) => p.latin).sort()).toEqual(["i", "j", "s"]);
  });
  it("all pairs round-trip", () => {
    for (const pair of HOMOGLYPHS) {
      expect(swapTwins(pair.latin, "latin-to-cyrillic", "extended").output).toBe(pair.cyrillic);
      expect(swapTwins(pair.cyrillic, "cyrillic-to-latin", "extended").output).toBe(pair.latin);
    }
  });
  it("case mirrors through swap (A↔А, a↔а)", () => {
    expect(swapTwins("A", "latin-to-cyrillic", "strict").output).toBe("А");
    expect(swapTwins("a", "latin-to-cyrillic", "strict").output).toBe("а");
    expect(swapTwins("А", "cyrillic-to-latin", "strict").output).toBe("A");
  });
});

describe("Visual twin swap", () => {
  // Built from codepoints so the test itself cannot contain homoglyphs.
  const asciiNetworkSecurity = String.fromCodePoint(
    0x4e, 0x65, 0x74, 0x77, 0x6f, 0x72, 0x6b, 0x20,
    0x53, 0x65, 0x63, 0x75, 0x72, 0x69, 0x74, 0x79,
  );
  const mixedNetworkSecurity = String.fromCodePoint(
    0x4e, 0x435, 0x74, 0x77, 0x43e, 0x72, 0x6b, 0x20,
    0x53, 0x435, 0x441, 0x75, 0x72, 0x69, 0x74, 0x443,
  );

  it("swaps only shared letterforms (per the strict table)", () => {
    const result = swapTwins(asciiNetworkSecurity, "latin-to-cyrillic", "strict");
    // e→е, o→о in "Network"; e→е, c→с, y→у in "Security".
    expect(result.output).toBe(mixedNetworkSecurity);
    expect(result.swapped).toBe(5);
  });
  it("leaves script-unique letters untouched", () => {
    const input = String.fromCodePoint(0x74, 0x20, 0x77, 0x20, 0x72, 0x20, 0x6b, 0x20, 0x53, 0x20, 0x75, 0x20, 0x69);
    const result = swapTwins(input, "latin-to-cyrillic", "strict");
    expect(result.output).toBe(input);
    expect(result.swapped).toBe(0);
  });
  it("reverts Cyrillic lookalikes back to ASCII", () => {
    const result = swapTwins(mixedNetworkSecurity, "cyrillic-to-latin", "strict");
    expect(result.output).toBe(asciiNetworkSecurity);
  });
  it("strict scope ignores extended-only pairs", () => {
    const sij = String.fromCodePoint(0x73, 0x69, 0x6a);
    expect(swapTwins(sij, "latin-to-cyrillic", "strict").output).toBe(sij);
    const extended = swapTwins(sij, "latin-to-cyrillic", "extended").output;
    expect(extended.codePointAt(0)).toBe(0x455); // ѕ
    expect(extended.codePointAt(1)).toBe(0x456); // і
    expect(extended.codePointAt(2)).toBe(0x458); // ј
  });
  it("twinOf reports direction", () => {
    expect(twinOf("e", "strict")?.direction).toBe("latin-to-cyrillic");
    expect(twinOf("е", "strict")?.direction).toBe("cyrillic-to-latin");
    expect(twinOf("q", "extended")).toBeNull();
  });
});
