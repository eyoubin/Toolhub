import { describe, expect, it } from "vitest";
import { analyzeText } from "../engine/detector";
import { normalizeText } from "../engine/normalizer";
import { diffTexts } from "../engine/diff";

describe("Mixed-script detection", () => {
  it("counts scripts and percentages", () => {
    const result = analyzeText("hello привет");
    expect(result.stats.latin).toBe(5);
    expect(result.stats.cyrillic).toBe(6);
    expect(result.percentages.latin + result.percentages.cyrillic).toBe(100);
    expect(result.mixedWords).toHaveLength(0);
  });
  it("detects mixed-alphabet words", () => {
    const result = analyzeText("payраl mixed");
    expect(result.mixedWords).toHaveLength(1);
    expect(result.mixedWords[0]?.word).toBe("payраl");
    expect(result.anomaly.level).toBe("warning");
  });
  it("catches homoglyph spoofs (Cyrillic а inside Latin word)", () => {
    const result = analyzeText("pаypal"); // 'а' is U+0430
    expect(result.mixedWords.length).toBeGreaterThan(0);
  });
  it("clean text has no anomaly", () => {
    expect(analyzeText("Привет, мир!").anomaly.level).toBe("none");
    expect(analyzeText("Hello, world!").anomaly.level).toBe("none");
  });
});

describe("Normalization", () => {
  it("word majority resolves lookalikes to Latin", () => {
    const result = normalizeText("hеllo", "auto", "strict"); // е is U+0435
    expect(result.output).toBe("hello");
    expect(result.wordsFixed).toBe(1);
  });
  it("word majority resolves lookalikes to Cyrillic (codepoint-checked)", () => {
    // "олa": о,л Cyrillic + a Latin → majority Cyrillic → a → а (U+0430)
    const result = normalizeText("олa", "auto", "strict");
    expect(result.wordsFixed).toBe(1);
    expect(result.output.codePointAt(2)).toBe(0x430);
  });
  it("script-unique letters stay untouched while twins resolve", () => {
    // "prивет" built from codepoints: p, r Latin + и, в, е, т Cyrillic.
    const input =
      String.fromCodePoint(0x70, 0x72, 0x438, 0x432, 0x435, 0x442) + " q";
    const result = normalizeText(input, "auto", "extended");
    expect(result.wordsFixed).toBe(1);
    expect(result.output.codePointAt(0)).toBe(0x440); // p → р
    expect(result.output[1]).toBe("r"); // r has no twin — stays Latin
  });
  it("force-cyrillic converts every eligible rogue in a mixed word", () => {
    // "hеllo": o→о (U+043E) joins the Cyrillic side; h/l have no twins.
    const forced = normalizeText("hеllo", "force-cyrillic", "strict");
    expect(forced.output.codePointAt(4)).toBe(0x43e);
    const pure = normalizeText("hello", "force-cyrillic", "strict");
    expect(pure.output).toBe("hello"); // not mixed — untouched
  });
});

describe("Diff", () => {
  it("identical text yields one unchanged segment", () => {
    expect(diffTexts("abc", "abc")).toEqual([{ text: "abc", changed: false }]);
  });
  it("highlights only the changed middle", () => {
    const segments = diffTexts("привет мир", "приветнір");
    const changed = segments.filter((s) => s.changed).map((s) => s.text).join("");
    expect(changed).toBe("ні");
  });
  it("handles additions", () => {
    const segments = diffTexts("abc", "abcdef");
    const changed = segments.filter((s) => s.changed).map((s) => s.text).join("");
    expect(changed).toBe("def");
  });
  it("handles multi-line documents", () => {
    const before = "line1\nline2\nline3";
    const after = "line1\nline-two\nline3";
    const segments = diffTexts(before, after);
    const changed = segments.filter((s) => s.changed).map((s) => s.text).join("");
    expect(changed).toBe("-two");
  });
});
