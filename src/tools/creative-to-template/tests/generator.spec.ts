import { describe, expect, it } from "vitest";
import { convertToTemplate } from "../engine/generator";
import { applyToHtmlTextNodes } from "@/lib/html-text";

describe("Creative → Template generator", () => {
  it("replaces words with same-length neutral words", () => {
    const result = convertToTemplate("Win your FREE prize today", {
      mode: "neutral",
      randomizeNumbers: false,
      seed: 42,
    });
    const words = result.output.split(" ");
    expect(words).toHaveLength(5);
    expect(words[1]).toHaveLength(4); // your → same length
    expect(words[2]).toHaveLength(4); // FREE → same length, uppercased
    expect(words[2]).toBe(words[2].toUpperCase());
    expect(words[4]).toHaveLength(5); // today → same length
    expect(result.wordsReplaced).toBe(5);
  });

  it("removes offer vocabulary — no spam words survive", () => {
    const result = convertToTemplate(
      "Exclusive viagra casino winner lottery offer for you",
      { mode: "neutral", randomizeNumbers: false, seed: 7 },
    );
    for (const spam of ["viagra", "casino", "lottery", "exclusive", "winner", "offer"]) {
      expect(result.output.toLowerCase()).not.toContain(spam);
    }
  });

  it("is deterministic for the same seed", () => {
    const a = convertToTemplate("The quick brown fox jumps over the lazy dog", {
      mode: "neutral",
      randomizeNumbers: true,
      seed: 1234,
    });
    const b = convertToTemplate("The quick brown fox jumps over the lazy dog", {
      mode: "neutral",
      randomizeNumbers: true,
      seed: 1234,
    });
    expect(a.output).toBe(b.output);
    expect(a.seed).toBe(1234);
  });

  it("differs across random seeds", () => {
    const a = convertToTemplate("some words here and there", {
      mode: "neutral",
      randomizeNumbers: false,
    });
    const b = convertToTemplate("some words here and there", {
      mode: "neutral",
      randomizeNumbers: false,
    });
    // With near-certainty two random seeds differ somewhere.
    expect(a.output === b.output && a.seed === b.seed).toBe(false);
  });

  it("randomizes digits when enabled, keeps them when disabled", () => {
    const on = convertToTemplate("Call 0700-123456 now", {
      mode: "neutral",
      randomizeNumbers: true,
      seed: 5,
    });
    expect(on.output).not.toContain("0700-123456");
    // Every word is replaced; the phone keeps its shape: word + digits + word.
    expect(on.output).toMatch(/^\S+ \d{4}-\d{6} \S+$/);
    const off = convertToTemplate("Call 0700-123456 now", {
      mode: "neutral",
      randomizeNumbers: false,
      seed: 5,
    });
    expect(off.output).toContain("0700-123456");
  });

  it("never touches [tokens], {a,x} or (Aa,x) macros", () => {
    const result = convertToTemplate(
      "Dear [username], ref {a,12} bound (Aa,22)",
      { mode: "neutral", randomizeNumbers: true, seed: 3 },
    );
    expect(result.output).toContain("[username]");
    expect(result.output).toContain("{a,12}");
    expect(result.output).toContain("(Aa,22)");
  });

  it("keeps URLs and emails intact", () => {
    const result = convertToTemplate(
      "Visit https://example.com/[click] or mail info@example.com",
      { mode: "neutral", randomizeNumbers: true, seed: 9 },
    );
    expect(result.output).toContain("https://example.com/[click]");
    expect(result.output).toContain("info@example.com");
  });

  it("preserves punctuation and whitespace exactly", () => {
    const source = "Hello, world! (Yes: really.)";
    const result = convertToTemplate(source, {
      mode: "neutral",
      randomizeNumbers: false,
      seed: 11,
    });
    expect(result.output.replace(/[\p{L}]+/gu, "W")).toBe(
      source.replace(/[\p{L}]+/gu, "W"),
    );
  });

  // DOMParser only exists in a browser/jsdom — this part runs in the
  // browser verification pass; skipped gracefully in plain Node.
  it.runIf(typeof DOMParser !== "undefined")(
    "works through full HTML with structure intact",
    () => {
      const html = [
        '<div class="offer">',
        "  <h1>HUGE SAVINGS</h1>",
        "  <p>Dear [username], buy now and win!</p>",
        '  <a href="https://shop.example.com/x">Shop today</a>',
        "</div>",
      ].join("\n");
      const output = applyToHtmlTextNodes(html, (nodeText) =>
        convertToTemplate(nodeText, {
          mode: "lorem",
          randomizeNumbers: true,
          seed: 21,
        }).output,
      );
      expect(output).toContain('<div class="offer">');
      expect(output).toContain("<h1>");
      expect(output).toContain('href="https://shop.example.com/x"');
      expect(output).toContain("[username]");
      expect(output.toLowerCase()).not.toContain("savings");
      expect(output.toLowerCase()).not.toContain("buy now");
    },
  );
});
