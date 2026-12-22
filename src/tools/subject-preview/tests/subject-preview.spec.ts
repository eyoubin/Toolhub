import { describe, expect, it } from "vitest";
import {
  approxWidth,
  charWidth,
  evaluateSubject,
  getProfile,
  MAX_PREHEADER_CHARS,
  MAX_SUBJECT_CHARS,
  PROFILES,
  subjectCharCount,
  truncateToWidth,
} from "../engine";

const QUICK_SUBJECT = "Quick question";
const SHORT_PREHEADER = "Short preheader";

describe("charWidth categories", () => {
  it("measures ASCII lowercase, uppercase, digits, and space", () => {
    expect(charWidth("a".codePointAt(0)!)).toBe(1);
    expect(charWidth("b".codePointAt(0)!)).toBe(1);
    expect(charWidth("5".codePointAt(0)!)).toBe(1);
    expect(charWidth("A".codePointAt(0)!)).toBe(1.15);
    expect(charWidth("Q".codePointAt(0)!)).toBe(1.15);
    expect(charWidth(" ".codePointAt(0)!)).toBe(0.5);
  });

  it("measures narrow punctuation and letters", () => {
    for (const ch of ".,:;'|!il") {
      expect(charWidth(ch.codePointAt(0)!), ch).toBe(0.5);
    }
    expect(charWidth("i".codePointAt(0)!)).toBe(0.5);
    expect(charWidth("l".codePointAt(0)!)).toBe(0.5);
  });

  it("measures wide-ish letters and symbols", () => {
    for (const ch of "mwMW@") {
      expect(charWidth(ch.codePointAt(0)!), ch).toBe(1.4);
    }
  });

  it("measures CJK, Hangul, and emoji as double width", () => {
    expect(charWidth(0x4e00)).toBe(2);
    expect(charWidth(0x6f22)).toBe(2);
    expect(charWidth(0x1100)).toBe(2);
    expect(charWidth(0xac00)).toBe(2);
    expect(charWidth(0x20000)).toBe(2);
    expect(charWidth(0x1f600)).toBe(2);
  });

  it("measures combining marks and zero-width characters as zero", () => {
    expect(charWidth(0x0301)).toBe(0);
    expect(charWidth(0x200b)).toBe(0);
    expect(charWidth(0x200d)).toBe(0);
    expect(charWidth(0xfe0f)).toBe(0);
    expect(charWidth(0xfeff)).toBe(0);
    expect(charWidth(0x0007)).toBe(0);
  });
});

describe("approxWidth", () => {
  it("sums code point widths and handles surrogate pairs", () => {
    expect(approxWidth("")).toBe(0);
    expect(approxWidth("abcdef")).toBe(6);
    expect(approxWidth("A")).toBe(1.15);
    expect(approxWidth("a b")).toBe(2.5);
    expect(approxWidth("Hi!")).toBe(2.15);
    expect(approxWidth("e\u0301")).toBe(1);
    expect(approxWidth("\u6f22a")).toBe(3);
    expect(approxWidth("\u{1F600}!")).toBe(2.5);
  });
});

describe("truncateToWidth", () => {
  it("returns the original text when it fits", () => {
    const result = truncateToWidth("abcdef", 6);
    expect(result).toEqual({
      text: "abcdef",
      width: 6,
      truncated: false,
      keptCodePoints: 6,
      totalCodePoints: 6,
    });
  });

  it("truncates with an ellipsis when the text overflows", () => {
    const result = truncateToWidth("abcdefghij", 6);
    expect(result.text).toBe("abcd...");
    expect(result.truncated).toBe(true);
    expect(result.keptCodePoints).toBe(4);
    expect(result.totalCodePoints).toBe(10);
    expect(result.width).toBe(5.5);
    expect(result.width).toBeLessThanOrEqual(6);
  });

  it("never splits surrogate pairs", () => {
    const result = truncateToWidth("\u{1F600}".repeat(4), 6);
    expect(result.text).toBe("\u{1F600}\u{1F600}...");
    expect(result.text.length).toBe(7);
    expect(Array.from(result.text).length).toBe(5);
    expect(result.keptCodePoints).toBe(2);
    expect(result.totalCodePoints).toBe(4);
    expect(result.width).toBe(5.5);
  });

  it("keeps combining marks attached to the last kept base character", () => {
    const result = truncateToWidth("ae\u0301xxxx", 3.5);
    expect(result.text).toBe("ae\u0301...");
    expect(result.text.includes("\u0301")).toBe(true);
    expect(result.keptCodePoints).toBe(3);
    expect(result.totalCodePoints).toBe(7);
    expect(result.width).toBe(3.5);
  });

  it("does not orphan a combining mark when its base does not fit", () => {
    const result = truncateToWidth("e\u0301xxxx", 2);
    expect(result.text).toBe("...");
    expect(result.text.includes("\u0301")).toBe(false);
    expect(result.keptCodePoints).toBe(0);
    expect(result.width).toBe(1.5);
  });

  it("returns just the ellipsis when even the ellipsis does not fit", () => {
    const result = truncateToWidth("hello", 1);
    expect(result.text).toBe("...");
    expect(result.truncated).toBe(true);
    expect(result.keptCodePoints).toBe(0);
    expect(result.totalCodePoints).toBe(5);
    expect(result.width).toBe(1.5);

    const zero = truncateToWidth("hello", 0);
    expect(zero.text).toBe("...");
    expect(zero.truncated).toBe(true);
  });

  it("trims trailing spaces before appending the ellipsis", () => {
    const result = truncateToWidth("abc def ghi", 5);
    expect(result.text).toBe("abc...");
    expect(result.keptCodePoints).toBe(3);
    expect(result.width).toBe(4.5);
  });
});

describe("profiles", () => {
  it("exposes the documented column budgets", () => {
    const expected: Array<[string, string, string, number, number]> = [
      ["gmail-mobile", "Gmail", "Mobile", 34, 70],
      ["gmail-desktop", "Gmail", "Desktop", 70, 100],
      ["outlook-mobile", "Outlook", "Mobile", 32, 70],
      ["outlook-desktop", "Outlook", "Desktop", 58, 90],
      ["apple-mail-mobile", "Apple Mail", "Mobile", 30, 60],
      ["apple-mail-desktop", "Apple Mail", "Desktop", 62, 95],
    ];
    expect(PROFILES).toHaveLength(expected.length);
    expected.forEach(([id, client, device, subjectWidth, preheaderWidth], index) => {
      const profile = PROFILES[index]!;
      expect(profile.id).toBe(id);
      expect(profile.client).toBe(client);
      expect(profile.device).toBe(device);
      expect(profile.subjectWidth).toBe(subjectWidth);
      expect(profile.preheaderWidth).toBe(preheaderWidth);
      expect(profile.notes.length).toBeGreaterThan(0);
    });
    expect(getProfile("gmail-mobile")?.subjectWidth).toBe(34);
    expect(getProfile("does-not-exist")).toBeUndefined();
  });
});

describe("evaluateSubject", () => {
  it("does not truncate a short subject in any profile", () => {
    const { results, warnings } = evaluateSubject(QUICK_SUBJECT, SHORT_PREHEADER);
    expect(warnings).toHaveLength(0);
    expect(results).toHaveLength(PROFILES.length);
    for (const result of results) {
      expect(result.subject.preview).toBe(QUICK_SUBJECT);
      expect(result.subject.truncated).toBe(false);
      expect(result.subject.overflow).toBe(0);
      expect(result.subject.limit).toBe(getProfile(result.profileId)?.subjectWidth);
      expect(result.preheader.preview).toBe(SHORT_PREHEADER);
      expect(result.preheader.truncated).toBe(false);
      expect(result.preheader.overflow).toBe(0);
    }
  });

  it("truncates a long subject with positive overflow in every profile", () => {
    const subject = "a".repeat(120);
    const { results } = evaluateSubject(subject, "");
    for (const result of results) {
      expect(result.subject.truncated).toBe(true);
      expect(result.subject.width).toBe(120);
      expect(result.subject.overflow).toBeGreaterThan(0);
      expect(result.subject.overflow).toBe(120 - result.subject.limit);
      expect(result.subject.preview.endsWith("...")).toBe(true);
    }
    const gmailMobile = results.find((result) => result.profileId === "gmail-mobile")!;
    expect(gmailMobile.subject.limit).toBe(34);
    expect(gmailMobile.subject.preview).toBe(`${"a".repeat(32)}...`);
    expect(gmailMobile.subject.overflow).toBe(86);
  });

  it("truncates wide CJK and emoji earlier than ASCII for the same code point count", () => {
    const ascii = evaluateSubject("a".repeat(40), "");
    const cjk = evaluateSubject("\u6f22".repeat(40), "");
    const emoji = evaluateSubject("\u{1F600}".repeat(40), "");

    const asciiGmail = ascii.results.find((result) => result.profileId === "gmail-mobile")!;
    const cjkGmail = cjk.results.find((result) => result.profileId === "gmail-mobile")!;
    const emojiGmail = emoji.results.find((result) => result.profileId === "gmail-mobile")!;

    expect(asciiGmail.subject.width).toBe(40);
    expect(cjkGmail.subject.width).toBe(80);
    expect(emojiGmail.subject.width).toBe(80);
    expect(Array.from(cjkGmail.subject.preview).length).toBeLessThan(
      Array.from(asciiGmail.subject.preview).length,
    );
    expect(Array.from(emojiGmail.subject.preview).length).toBeLessThan(
      Array.from(asciiGmail.subject.preview).length,
    );
    expect(cjkGmail.subject.preview).toBe(`${"\u6f22".repeat(16)}...`);
    expect(emojiGmail.subject.preview).toBe(`${"\u{1F600}".repeat(16)}...`);
    expect(cjkGmail.subject.overflow).toBe(46);
  });

  it("appends a custom profile when a valid custom width is provided", () => {
    const { results, warnings } = evaluateSubject("Hello", "Preview", PROFILES, {
      customWidth: 20,
    });
    expect(warnings).toHaveLength(0);
    expect(results).toHaveLength(PROFILES.length + 1);
    const custom = results[results.length - 1]!;
    expect(custom.profileId).toBe("custom");
    expect(custom.label).toBe("Custom width");
    expect(custom.client).toBe("Custom");
    expect(custom.device).toBe("Custom");
    expect(custom.subject.limit).toBe(20);
    expect(custom.preheader.limit).toBe(20);
    expect(custom.subject.truncated).toBe(false);

    const lower = evaluateSubject("Hello", "", PROFILES, { customWidth: 1 });
    expect(lower.results).toHaveLength(PROFILES.length + 1);
    expect(lower.results[lower.results.length - 1]!.subject.limit).toBe(1);

    const upper = evaluateSubject("Hello", "", PROFILES, { customWidth: 200 });
    expect(upper.results).toHaveLength(PROFILES.length + 1);
    expect(upper.results[upper.results.length - 1]!.subject.limit).toBe(200);
  });

  it("ignores out-of-range or non-integer custom widths with a warning", () => {
    for (const customWidth of [0, 201, -5, 12.5, Number.NaN]) {
      const { results, warnings } = evaluateSubject("Hello", "", PROFILES, { customWidth });
      expect(results, String(customWidth)).toHaveLength(PROFILES.length);
      expect(results.some((result) => result.profileId === "custom")).toBe(false);
      expect(warnings.some((warning) => /Custom width must be/i.test(warning))).toBe(true);
    }
  });

  it("truncates long preheaders independently of the subject", () => {
    const preheader = "p".repeat(120);
    const { results } = evaluateSubject("Hi", preheader, PROFILES);
    for (const result of results) {
      expect(result.subject.truncated).toBe(false);
      expect(result.preheader.truncated).toBe(true);
      expect(result.preheader.width).toBe(120);
      expect(result.preheader.overflow).toBe(120 - result.preheader.limit);
      expect(result.preheader.overflow).toBeGreaterThan(0);
      expect(result.preheader.preview.endsWith("...")).toBe(true);
    }
    const gmailMobile = results.find((result) => result.profileId === "gmail-mobile")!;
    expect(gmailMobile.preheader.limit).toBe(70);
    expect(gmailMobile.preheader.preview).toBe(`${"p".repeat(68)}...`);
    expect(gmailMobile.preheader.overflow).toBe(50);
  });

  it("reports zero width for an empty preheader", () => {
    const { results } = evaluateSubject("Hello", "", PROFILES);
    for (const result of results) {
      expect(result.preheader.preview).toBe("");
      expect(result.preheader.width).toBe(0);
      expect(result.preheader.truncated).toBe(false);
      expect(result.preheader.overflow).toBe(0);
      expect(result.preheader.limit).toBeGreaterThan(0);
    }
  });

  it("normalizes line breaks, tabs, and control characters for measurement", () => {
    const { results } = evaluateSubject("Hi\nthere\ttab\u0007", "  Pre\r\nheader", PROFILES);
    const first = results[0]!;
    expect(first.subject.preview).toBe("Hi there tab");
    expect(first.preheader.preview).toBe("  Pre header");
  });

  it("caps input at 500 code points and warns beyond the cap", () => {
    const over = evaluateSubject("a".repeat(501), "b".repeat(600), PROFILES);
    expect(over.warnings).toHaveLength(2);
    expect(over.warnings.join(" ")).toContain(String(MAX_SUBJECT_CHARS));
    expect(over.warnings.join(" ")).toContain(String(MAX_PREHEADER_CHARS));
    for (const result of over.results) {
      expect(result.subject.width).toBe(500);
      expect(result.preheader.width).toBe(500);
    }

    const exact = evaluateSubject("a".repeat(500), "b".repeat(500), PROFILES);
    expect(exact.warnings).toHaveLength(0);
    expect(exact.results[0]!.subject.width).toBe(500);
    expect(exact.results[0]!.preheader.width).toBe(500);
  });

  it("counts subject characters in Unicode code points", () => {
    expect(subjectCharCount("")).toBe(0);
    expect(subjectCharCount("abc")).toBe(3);
    expect(subjectCharCount("\u{1F600}a")).toBe(2);
    expect(subjectCharCount("e\u0301")).toBe(2);
    expect(MAX_SUBJECT_CHARS).toBe(500);
    expect(MAX_PREHEADER_CHARS).toBe(500);
  });
});
