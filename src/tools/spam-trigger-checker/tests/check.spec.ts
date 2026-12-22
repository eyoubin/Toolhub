import { describe, expect, it } from "vitest";
import { analyzeSpam, extractEmails } from "../engine/check";

describe("Spam trigger word detection", () => {
  it("detects trigger words with counts and samples", () => {
    const report = analyzeSpam("Get your FREE bonus now — winner!");
    const words = report.hits.find((h) => h.id === "triggerWords");
    expect(words).toBeDefined();
    expect(words?.count).toBeGreaterThanOrEqual(3);
    expect(words?.samples).toContain("FREE");
  });
  it("does not match substrings inside ordinary words", () => {
    // Word boundaries: "coffee" ≠ "free", "clicker" ≠ "click".
    const report = analyzeSpam("coffee time clicker");
    const words = report.hits.find((h) => h.id === "triggerWords");
    expect(words?.count ?? 0).toBe(0);
  });
  it("is case-insensitive and reports highlights", () => {
    const report = analyzeSpam("URGENT: free money inside");
    expect(report.highlights.length).toBeGreaterThanOrEqual(2);
    const first = report.highlights[0] as { start: number; end: number };
    const slice = "URGENT: free money inside".slice(first.start, first.end);
    expect(slice.toLowerCase()).toMatch(/urgent|free|money/);
  });
});

describe("Spam phrase detection", () => {
  it("detects classic phrases", () => {
    const report = analyzeSpam("Act now! This is a limited time offer — money back guarantee.");
    const phrases = report.hits.find((h) => h.id === "spamPhrases");
    expect(phrases?.count).toBeGreaterThanOrEqual(3);
  });
  it("clean text stays clean", () => {
    const report = analyzeSpam(
      "Hi Maria, attached is the project plan we discussed. Could you review section two before Thursday?",
    );
    expect(report.score).toBeLessThan(20);
    expect(report.level).toBe("low");
    expect(report.hits).toHaveLength(0);
  });
});

describe("Punctuation and formatting signals", () => {
  it("caps ALL-CAPS, exclamations and repeated punctuation", () => {
    const text = "URGENT URGENT URGENT URGENT URGENT URGENT!!! ??? !!!!";
    const report = analyzeSpam(text);
    const all = report.hits.reduce((s, h) => s + h.points, 0);
    const caps = report.hits.find((h) => h.id === "allCaps");
    const excl = report.hits.find((h) => h.id === "exclamations");
    expect(caps).toBeDefined();
    expect(excl).toBeDefined();
    if (caps && excl) {
      expect(caps.points).toBeLessThanOrEqual(caps.weight * caps.count);
      expect(excl.points).toBeLessThanOrEqual(10);
    }
    expect(excl?.points).toBeLessThanOrEqual(10);
    expect(all).toBeGreaterThan(0);
  });
  it("counts currency amounts and emojis", () => {
    const report = analyzeSpam("Win $500 🎉 🎉 🎉 or €1000 every week 🎉");
    expect(report.hits.find((h) => h.id === "moneySymbols")?.count).toBe(2);
    expect(report.hits.find((h) => h.id === "emojis")?.count).toBe(4);
  });
});

describe("HTML-specific signals", () => {
  it("flags shorteners, hidden text and tiny fonts", () => {
    const html = [
      '<a href="https://bit.ly/x">link</a>',
      '<a href="https://t.co/y">link</a>',
      '<span style="display:none">keyword stuffing</span>',
      '<p style="font-size:8px">fine print</p>',
      '<p style="color:#ff0000">red alert</p>',
    ].join("");
    const report = analyzeSpam("some text", html);
    const shorteners = report.hits.find((h) => h.id === "shorteners");
    expect(shorteners?.count).toBe(2);
    expect(report.hits.find((h) => h.id === "hiddenText")).toBeDefined();
    expect(report.hits.find((h) => h.id === "tinyFonts")?.count).toBe(1);
    expect(report.hits.find((h) => h.id === "redText")?.count).toBe(1);
    expect(report.htmlSignals?.base64Images).toBe(0);
  });
  it("flags image-heavy text-poor creatives", () => {
    const html =
      '<img src="a.png"><img src="b.png"><img src="c.png"><img src="d.png">';
    const report = analyzeSpam("Buy!", html);
    expect(report.hits.find((h) => h.id === "imageHeavy")).toBeDefined();
  });
  it("flags excessive link density", () => {
    const links = Array.from({ length: 10 }, (_, i) => `<a href="p${i}">x</a>`).join("");
    const report = analyzeSpam("short", links);
    expect(report.hits.find((h) => h.id === "tooManyLinks")).toBeDefined();
  });
});

describe("Score and levels", () => {
  it("caps the score at 100 and grades levels", () => {
    const dirty = Array.from({ length: 30 }, () => "free viagra casino winner!").join(" ") +
      " URGENT URGENT URGENT!!! ??? $500 €900 act now click here";
    const report = analyzeSpam(dirty);
    expect(report.score).toBeLessThanOrEqual(100);
    expect(report.level).toBe("high");
  });
  it("medium text lands in the middle band", () => {
    const report = analyzeSpam("Hurry! Limited offer — free trial. URGENT reply needed!!!");
    expect(report.level).toBe("medium");
  });
});

describe("Multilingual dictionaries", () => {
  it.each([
    ["fr", "Cliquez ici — offre limitée!"],
    ["nl", "Klik hier — beperkte tijd!"],
    ["da", "Klik her — begrænset tid!"],
    ["sv", "Klicka här — begränsad tid!"],
  ])("detects %s vocabulary", (language, text) => {
    const report = analyzeSpam(text, undefined, language);
    expect(report.language).toBe(language);
    expect(report.vocabulary.length).toBeGreaterThanOrEqual(2);
    expect(report.vocabulary.every((item) => item.source.length > 0)).toBe(true);
  });

  it("matches French words without accents and keeps source ranges correct", () => {
    const text = "Felicitations, offre limitee.";
    const report = analyzeSpam(text, undefined, "fr");
    expect(report.vocabulary.map((item) => item.term)).toEqual([
      "Felicitations",
      "offre limitee",
    ]);
    for (const item of report.vocabulary) {
      expect(text.slice(item.start, item.end)).toBe(item.term);
    }
  });

  it("falls back to English for an unknown language", () => {
    const report = analyzeSpam("FREE bonus", undefined, "xx");
    expect(report.language).toBe("en");
    expect(report.vocabulary.length).toBeGreaterThanOrEqual(2);
  });
});

describe("extractEmails", () => {
  it("extracts unique lowercased emails", () => {
    expect(extractEmails("a@B.com, c@d.com; a@b.com")).toEqual(["a@b.com", "c@d.com"]);
  });
  it("returns empty for none", () => {
    expect(extractEmails("no emails here")).toEqual([]);
  });
});
