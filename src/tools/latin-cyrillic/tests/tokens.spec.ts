import { describe, expect, it } from "vitest";
import { convert } from "../engine/transliterator";
import { swapTwins } from "../engine/homoglyphs";
import { normalizeText } from "../engine/normalizer";
import { generateTestText } from "../engine/generator";
import { standards } from "../data/standards";

const gostB = standards[0]!;

describe("Placeholder token protection (latin-cyrillic)", () => {
  it("convert mode leaves [tokens] untouched", () => {
    const result = convert(
      "mail [username] now",
      gostB,
      "latin-to-cyrillic",
      { preserveExcluded: false },
    );
    expect(result.output).toContain("[username]");
    expect(result.output).not.toContain("[юзернаме]");
    expect(result.output.startsWith("маил")).toBe(true);
  });
  it("convert mode leaves {a,12} macros untouched", () => {
    const result = convert("ref {a,12} end", gostB, "latin-to-cyrillic", {
      preserveExcluded: false,
    });
    expect(result.output).toContain("{a,12}");
  });
  it("twins mode never swaps inside [tokens]", () => {
    const result = swapTwins("Welcome [username] page", "latin-to-cyrillic", "strict");
    expect(result.output).toContain("[username]");
    // W е l с о m е … раgе — e/c/o/e + p/a/e swap (p IS a strict twin).
    expect(result.output.codePointAt(0)).toBe(0x57); // W stays Latin
    expect(result.output.codePointAt(1)).toBe(0x435); // е Cyrillic
    expect(result.output.codePointAt(2)).toBe(0x6c); // l stays Latin
    expect(result.output.codePointAt(3)).toBe(0x441); // с Cyrillic
    expect(result.output.codePointAt(4)).toBe(0x43e); // о Cyrillic
    expect(result.output.codePointAt(5)).toBe(0x6d); // m stays Latin
    expect(result.swapped).toBe(7);
  });
  it("cyrillic-to-latin twins revert lookalikes around tokens", () => {
    const result = swapTwins("Nеtwоrk [username]", "cyrillic-to-latin", "strict");
    expect(result.output).toBe("Network [username]");
  });
  it("normalize skips words inside tokens", () => {
    const result = normalizeText("[е] hеllo", "auto", "strict");
    // "[е]" — the mixed word inside brackets is untouched; hello is fixed.
    expect(result.output).toBe("[е] hello");
    expect(result.wordsFixed).toBe(1);
  });
  it("generator never injects twins into tokens", () => {
    const result = generateTestText("[username] test text", {
      ratio: 1,
      scope: "strict",
    });
    expect(result.output).toContain("[username]");
    expect(result.eligible).toBeGreaterThan(0);
    expect(result.output.includes("tеst")).toBe(true);
  });
});
