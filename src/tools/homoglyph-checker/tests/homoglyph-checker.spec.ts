import { describe, expect, it } from "vitest";
import {
  analyzeHomoglyphs,
  CONFUSABLES,
  confusableFor,
  decodePunycodeLabel,
  MAX_INPUT_BYTES,
  scriptOfCodePoint,
  type AnalyzeOptions,
  type AnalyzeSuccess,
} from "../engine";

function expectSuccess(input: string, options?: AnalyzeOptions): AnalyzeSuccess {
  const result = analyzeHomoglyphs(input, options);
  if (result.status !== "success") {
    throw new Error("Expected success result, got " + result.status);
  }
  return result;
}

describe("scriptOfCodePoint", () => {
  it("maps the documented script ranges", () => {
    expect(scriptOfCodePoint(0x0041)).toBe("Latin");
    expect(scriptOfCodePoint(0x007a)).toBe("Latin");
    expect(scriptOfCodePoint(0x00e9)).toBe("Latin");
    expect(scriptOfCodePoint(0x1e00)).toBe("Latin");
    expect(scriptOfCodePoint(0x0430)).toBe("Cyrillic");
    expect(scriptOfCodePoint(0x2de0)).toBe("Cyrillic");
    expect(scriptOfCodePoint(0xa640)).toBe("Cyrillic");
    expect(scriptOfCodePoint(0x03b1)).toBe("Greek");
    expect(scriptOfCodePoint(0x1f00)).toBe("Greek");
    expect(scriptOfCodePoint(0x0531)).toBe("Armenian");
    expect(scriptOfCodePoint(0x05d0)).toBe("Hebrew");
    expect(scriptOfCodePoint(0x0627)).toBe("Arabic");
    expect(scriptOfCodePoint(0xfb50)).toBe("Arabic");
    expect(scriptOfCodePoint(0x4e00)).toBe("CJK");
    expect(scriptOfCodePoint(0x3400)).toBe("CJK");
    expect(scriptOfCodePoint(0x3042)).toBe("Hiragana");
    expect(scriptOfCodePoint(0x30a2)).toBe("Katakana");
    expect(scriptOfCodePoint(0xac00)).toBe("Hangul");
    expect(scriptOfCodePoint(0x1100)).toBe("Hangul");
    expect(scriptOfCodePoint(0x0915)).toBe("Devanagari");
    expect(scriptOfCodePoint(0x0e01)).toBe("Thai");
    expect(scriptOfCodePoint(0x0030)).toBe("Common");
    expect(scriptOfCodePoint(0x002e)).toBe("Common");
  });
});

describe("confusable table", () => {
  it("contains curated Cyrillic, Greek, and Armenian lookalikes", () => {
    expect(CONFUSABLES.size).toBe(66);
    const cyrillicA = confusableFor(0x0430);
    expect(cyrillicA).toEqual({
      name: "CYRILLIC SMALL LETTER A",
      script: "Cyrillic",
      looksLike: "a",
    });
    const cyrillicO = confusableFor(0x043e);
    expect(cyrillicO?.looksLike).toBe("o");
    expect(cyrillicO?.script).toBe("Cyrillic");
    const greekAlpha = confusableFor(0x03b1);
    expect(greekAlpha?.looksLike).toBe("a");
    expect(greekAlpha?.script).toBe("Greek");
    const armenianOh = confusableFor(0x0585);
    expect(armenianOh?.looksLike).toBe("o");
    expect(armenianOh?.script).toBe("Armenian");
  });

  it("includes confident uppercase counterparts", () => {
    expect(confusableFor(0x0410)?.looksLike).toBe("A");
    expect(confusableFor(0x0391)?.looksLike).toBe("A");
    expect(confusableFor(0x03a1)?.looksLike).toBe("P");
    expect(confusableFor(0x0555)?.looksLike).toBe("O");
  });

  it("does not treat ordinary Latin letters as confusable entries", () => {
    expect(confusableFor(0x0061)).toBeUndefined();
    expect(confusableFor(0x0041)).toBeUndefined();
    expect(confusableFor(0x0030)).toBeUndefined();
  });
});

describe("decodePunycodeLabel", () => {
  it("decodes RFC 3492 sample vectors", () => {
    const bucher = decodePunycodeLabel("xn--bcher-kva");
    expect(bucher).toEqual({ ok: true, unicode: "b\u00fccher" });
    const paypal = decodePunycodeLabel("xn--pypal-4ve");
    expect(paypal.ok).toBe(true);
    if (paypal.ok) {
      expect(paypal.unicode).toBe("p\u0430ypal");
      expect(paypal.unicode.length).toBe(6);
      expect(paypal.unicode.charCodeAt(1)).toBe(0x0430);
    }
  });

  it("accepts uppercase xn-- prefix and payload", () => {
    expect(decodePunycodeLabel("XN--BCHER-KVA")).toEqual({
      ok: true,
      unicode: "b\u00fccher",
    });
  });

  it("rejects malformed labels and overflows", () => {
    const notPuny = decodePunycodeLabel("example");
    expect(notPuny.ok).toBe(false);
    const empty = decodePunycodeLabel("xn--");
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.message.length).toBeGreaterThan(0);
    const badDigit = decodePunycodeLabel("xn--!");
    expect(badDigit.ok).toBe(false);
    const overflow = decodePunycodeLabel("xn--99999999999999999999999999999999");
    expect(overflow.ok).toBe(false);
  });
});

describe("clean input analysis", () => {
  it("reports a plain domain without findings", () => {
    const result = expectSuccess("paypal.com");
    expect(result.findings).toEqual([]);
    expect(result.risk).toBe("none");
    expect(result.wordsWithMixedScripts).toBe(0);
    expect(result.invisibleCount).toBe(0);
    expect(result.domains).toHaveLength(1);
    const domain = result.domains[0];
    expect(domain.token).toBe("paypal.com");
    expect(domain.host).toBe("paypal.com");
    expect(domain.punycode).toBe(false);
    expect(domain.unicode).toBeNull();
    expect(domain.looksLike).toBe("paypal.com");
    expect(domain.findings).toBe(0);
    expect(result.summary).toBe(
      "No mixed-script confusable characters or invisible controls found.",
    );
  });

  it("does not flag accented Latin words", () => {
    const result = expectSuccess("caf\u00e9");
    expect(result.findings).toEqual([]);
    expect(result.risk).toBe("none");
    expect(result.scriptsDetected).toEqual([{ script: "Latin", count: 4 }]);
  });

  it("does not flag pure Cyrillic words but counts the script", () => {
    const result = expectSuccess("\u043f\u0440\u0438\u0432\u0435\u0442");
    expect(result.findings).toEqual([]);
    expect(result.risk).toBe("none");
    expect(result.wordsWithMixedScripts).toBe(0);
    expect(result.scriptsDetected).toContainEqual({ script: "Cyrillic", count: 6 });
  });

  it("counts mixed-script words even without a table confusable", () => {
    const result = expectSuccess("abc\u043b");
    expect(result.findings).toEqual([]);
    expect(result.risk).toBe("none");
    expect(result.wordsWithMixedScripts).toBe(1);
    expect(result.scriptsDetected).toContainEqual({ script: "Latin", count: 3 });
    expect(result.scriptsDetected).toContainEqual({ script: "Cyrillic", count: 1 });
  });
});

describe("mixed-script lookalike detection", () => {
  it("flags a Cyrillic a inside a domain", () => {
    const result = expectSuccess("p\u0430ypal.com");
    expect(result.risk).toBe("high");
    expect(result.wordsWithMixedScripts).toBe(1);
    expect(result.findings).toHaveLength(1);
    const finding = result.findings[0];
    expect(finding.index).toBe(1);
    expect(finding.char).toBe("\u0430");
    expect(finding.codePoint).toBe("U+0430");
    expect(finding.name).toBe("CYRILLIC SMALL LETTER A");
    expect(finding.script).toBe("Cyrillic");
    expect(finding.looksLike).toBe("a");
    expect(finding.severity).toBe("high");
    expect(finding.reason).toBe("mixed-script word");
    expect(finding.context).toBe("p\u0430ypal.com");
    expect(result.domains).toHaveLength(1);
    const domain = result.domains[0];
    expect(domain.host).toBe("p\u0430ypal.com");
    expect(domain.punycode).toBe(false);
    expect(domain.looksLike).toBe("paypal.com");
    expect(domain.findings).toBe(1);
    expect(result.summary).toBe("Found 1 finding; risk high.");
  });

  it("flags a Greek alpha inside a domain", () => {
    const result = expectSuccess("\u03b1pple.com");
    expect(result.findings).toHaveLength(1);
    const finding = result.findings[0];
    expect(finding.codePoint).toBe("U+03B1");
    expect(finding.looksLike).toBe("a");
    expect(finding.script).toBe("Greek");
    expect(finding.severity).toBe("high");
    expect(result.domains[0].looksLike).toBe("apple.com");
    expect(result.risk).toBe("high");
  });

  it("flags both Cyrillic o characters in a word", () => {
    const result = expectSuccess("g\u043e\u043egle");
    expect(result.findings).toHaveLength(2);
    expect(result.findings.map((finding) => finding.index)).toEqual([1, 2]);
    expect(result.findings.map((finding) => finding.looksLike)).toEqual(["o", "o"]);
    expect(result.findings.every((finding) => finding.codePoint === "U+043E")).toBe(true);
    expect(result.risk).toBe("high");
  });

  it("maps uppercase Cyrillic lookalikes", () => {
    const result = expectSuccess("P\u0410YPAL");
    expect(result.findings).toHaveLength(1);
    const finding = result.findings[0];
    expect(finding.index).toBe(1);
    expect(finding.codePoint).toBe("U+0410");
    expect(finding.looksLike).toBe("A");
    expect(finding.name).toBe("CYRILLIC CAPITAL LETTER A");
  });

  it("flags a lookalike in the local part of an email", () => {
    const result = expectSuccess("supp\u043ert@paypal.com");
    expect(result.findings).toHaveLength(1);
    const finding = result.findings[0];
    expect(finding.index).toBe(4);
    expect(finding.char).toBe("\u043e");
    expect(finding.codePoint).toBe("U+043E");
    expect(finding.looksLike).toBe("o");
    expect(finding.reason).toBe("mixed-script word");
    expect(result.domains).toHaveLength(1);
    expect(result.domains[0].token).toBe("supp\u043ert@paypal.com");
    expect(result.domains[0].host).toBe("paypal.com");
    expect(result.domains[0].findings).toBe(0);
    expect(result.risk).toBe("high");
  });

  it("flags a lookalike in a URL host and builds the skeleton", () => {
    const result = expectSuccess("https://p\u0430ypal.com/login");
    expect(result.findings).toHaveLength(1);
    const finding = result.findings[0];
    expect(finding.index).toBe(9);
    expect(finding.codePoint).toBe("U+0430");
    expect(result.domains).toHaveLength(1);
    const domain = result.domains[0];
    expect(domain.token).toBe("https://p\u0430ypal.com/login");
    expect(domain.host).toBe("p\u0430ypal.com");
    expect(domain.punycode).toBe(false);
    expect(domain.looksLike).toBe("paypal.com");
    expect(domain.findings).toBe(1);
    expect(result.risk).toBe("high");
  });
});

describe("punycode domains", () => {
  it("decodes a confusable punycode domain", () => {
    const result = expectSuccess("xn--pypal-4ve.com");
    expect(result.risk).toBe("high");
    expect(result.domains).toHaveLength(1);
    const domain = result.domains[0];
    expect(domain.token).toBe("xn--pypal-4ve.com");
    expect(domain.host).toBe("xn--pypal-4ve.com");
    expect(domain.punycode).toBe(true);
    expect(domain.unicode).toBe("p\u0430ypal.com");
    expect(domain.looksLike).toBe("paypal.com");
    expect(domain.findings).toBe(1);
    expect(result.findings).toHaveLength(1);
    const finding = result.findings[0];
    expect(finding.index).toBe(0);
    expect(finding.char).toBe("\u0430");
    expect(finding.codePoint).toBe("U+0430");
    expect(finding.looksLike).toBe("a");
    expect(finding.severity).toBe("high");
    expect(finding.reason).toBe("punycode domain");
    expect(finding.context).toBe("xn--pypal-4ve.com");
  });

  it("decodes a punycode host inside a URL", () => {
    const result = expectSuccess("https://xn--pypal-4ve.com/login");
    expect(result.domains).toHaveLength(1);
    const domain = result.domains[0];
    expect(domain.host).toBe("xn--pypal-4ve.com");
    expect(domain.punycode).toBe(true);
    expect(domain.unicode).toBe("p\u0430ypal.com");
    expect(domain.looksLike).toBe("paypal.com");
    expect(domain.findings).toBe(1);
    expect(result.findings[0].index).toBe(0);
    expect(result.risk).toBe("high");
  });

  it("does not flag a benign punycode label", () => {
    const result = expectSuccess("xn--bcher-kva.com");
    expect(result.risk).toBe("none");
    expect(result.findings).toEqual([]);
    const domain = result.domains[0];
    expect(domain.punycode).toBe(true);
    expect(domain.unicode).toBe("b\u00fccher.com");
    expect(domain.looksLike).toBe("b\u00fccher.com");
    expect(domain.findings).toBe(0);
  });

  it("warns when a punycode label cannot be decoded", () => {
    const result = expectSuccess(
      "xn--99999999999999999999999999999999.com",
    );
    expect(result.domains).toHaveLength(1);
    const domain = result.domains[0];
    expect(domain.punycode).toBe(true);
    expect(domain.unicode).toBeNull();
    expect(domain.findings).toBe(0);
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.warnings[0]).toContain("Could not decode punycode label");
    expect(result.findings).toEqual([]);
    expect(result.risk).toBe("none");
  });
});

describe("invisible and bidi characters", () => {
  it("flags a zero-width space as a warning", () => {
    const result = expectSuccess("hello\u200bworld");
    expect(result.findings).toHaveLength(1);
    const finding = result.findings[0];
    expect(finding.index).toBe(5);
    expect(finding.char).toBe("\u200b");
    expect(finding.codePoint).toBe("U+200B");
    expect(finding.name).toBe("ZERO WIDTH SPACE");
    expect(finding.severity).toBe("warning");
    expect(finding.reason).toBe("invisible character");
    expect(finding.context).toBe("hello\u200bworld");
    expect(result.invisibleCount).toBe(1);
    expect(result.risk).toBe("medium");
    expect(result.summary).toBe("Found 1 finding; risk medium.");
  });

  it("flags bidi controls as high severity with line context", () => {
    const result = expectSuccess("line1\nab\u202ecd\nline3");
    expect(result.findings).toHaveLength(1);
    const finding = result.findings[0];
    expect(finding.index).toBe(8);
    expect(finding.char).toBe("\u202e");
    expect(finding.codePoint).toBe("U+202E");
    expect(finding.name).toBe("RIGHT-TO-LEFT OVERRIDE");
    expect(finding.severity).toBe("high");
    expect(finding.reason).toBe("bidi control");
    expect(finding.context).toContain("\u202e");
    expect(finding.context).toContain("line1\n");
    expect(finding.context.length).toBeLessThanOrEqual(25);
    expect(result.invisibleCount).toBe(1);
    expect(result.risk).toBe("high");
  });

  it("flags a soft hyphen as an invisible character", () => {
    const result = expectSuccess("soft\u00adhyphen");
    expect(result.findings).toHaveLength(1);
    const finding = result.findings[0];
    expect(finding.index).toBe(4);
    expect(finding.codePoint).toBe("U+00AD");
    expect(finding.name).toBe("SOFT HYPHEN");
    expect(finding.severity).toBe("warning");
    expect(finding.reason).toBe("invisible character");
    expect(result.invisibleCount).toBe(1);
    expect(result.risk).toBe("medium");
  });

  it("counts multiple hidden characters", () => {
    const result = expectSuccess("a\u200bb\u202ec\u2060d\ufeff");
    expect(result.invisibleCount).toBe(4);
    expect(result.findings).toHaveLength(4);
    expect(result.findings.map((finding) => finding.codePoint)).toEqual([
      "U+200B",
      "U+202E",
      "U+2060",
      "U+FEFF",
    ]);
    expect(result.risk).toBe("high");
  });
});

describe("limits and result options", () => {
  it("reports empty and whitespace-only input", () => {
    expect(analyzeHomoglyphs("").status).toBe("empty-input");
    expect(analyzeHomoglyphs("   \n\t").status).toBe("empty-input");
  });

  it("reports oversized input with byte length", () => {
    const ascii = analyzeHomoglyphs("hello", { maxBytes: 4 });
    expect(ascii).toEqual({
      status: "too-large",
      byteLength: 5,
      maxBytes: 4,
    });
    const multibyte = analyzeHomoglyphs("\u0430", { maxBytes: 1 });
    expect(multibyte).toEqual({
      status: "too-large",
      byteLength: 2,
      maxBytes: 1,
    });
    expect(MAX_INPUT_BYTES).toBe(65536);
  });

  it("truncates findings at maxFindings and records a warning", () => {
    const result = expectSuccess("g\u043e\u043egle", { maxFindings: 1 });
    expect(result.findings).toHaveLength(1);
    expect(result.findings[0].index).toBe(1);
    expect(result.risk).toBe("high");
    expect(result.summary).toBe("Found 2 findings; risk high.");
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain("Findings truncated");
    expect(result.warnings[0]).toContain("2");
  });

  it("uses 200 findings as the default cap", () => {
    const input = "\u200b".repeat(205);
    const result = expectSuccess(input);
    expect(result.invisibleCount).toBe(205);
    expect(result.findings).toHaveLength(200);
    expect(result.warnings).toHaveLength(1);
    expect(result.risk).toBe("medium");
  });
});