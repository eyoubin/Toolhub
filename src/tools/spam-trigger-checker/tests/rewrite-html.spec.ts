// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { cleanCreative } from "../engine/rewrite";
import { resolveSpamLanguage } from "../engine/detect";
import { extractHtmlText } from "@/lib/html-text";

describe("cleanCreative on HTML", () => {
  it("rewrites visible text and keeps the markup", () => {
    const html =
      '<table class="x"><tr><td><a href="https://example.com/free">Click here</a> for your FREE bonus!!!</td></tr></table>';
    const result = cleanCreative(html, true);
    expect(result.text).toContain('href="https://example.com/free"');
    expect(result.text).toContain('class="x"');
    expect(result.text).toMatch(/see details/i);
    expect(result.text).toMatch(/complimentary/i);
    expect(result.text).not.toMatch(/FREE|bonus!!!/);
  });

  it("does not touch script or style content", () => {
    const html =
      "<html><head><style>.free{color:red}</style><script>var free = 1;</script></head><body><p>Free gift</p></body></html>";
    const result = cleanCreative(html, true);
    expect(result.text).toContain(".free{color:red}");
    expect(result.text).toContain("var free = 1;");
    expect(result.text).toMatch(/<p>gift|<p>Gift/);
  });

  it("keeps the doctype of a full document", () => {
    const html = "<!DOCTYPE html><html><body><p>Act now</p></body></html>";
    const result = cleanCreative(html, true);
    expect(result.text.startsWith("<!DOCTYPE html>")).toBe(true);
  });

  it("preserves source markup byte-for-byte outside changed text", () => {
    const html =
      "<!DOCTYPE html PUBLIC \"-//W3C//DTD XHTML 1.0 Transitional//EN\" \"http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd\">\n" +
      '<HTML data-X="A&amp;B"><body><A HREF="https://example.com/free?x=1&amp;y=2">Click here</A><!--keep--><script>var x="FREE";</script></body></HTML>';
    const result = cleanCreative(html, true);
    expect(result.text).toBe(
      "<!DOCTYPE html PUBLIC \"-//W3C//DTD XHTML 1.0 Transitional//EN\" \"http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd\">\n" +
        '<HTML data-X="A&amp;B"><body><A HREF="https://example.com/free?x=1&amp;y=2">See details</A><!--keep--><script>var x="FREE";</script></body></HTML>',
    );
  });

  it("does not rewrite hidden copy, attributes or head markup", () => {
    const html =
      '<style>.free{color:red}</style><meta name="x" content="FREE"><div hidden>FREE bonus</div><p title="FREE">Free gift</p>';
    const result = cleanCreative(html, true);
    expect(result.text).toContain('<style>.free{color:red}</style>');
    expect(result.text).toContain('<meta name="x" content="FREE">');
    expect(result.text).toContain('<div hidden>FREE bonus</div>');
    expect(result.text).toContain('title="FREE"');
    expect(result.text).toContain('<p title="FREE">Gift</p>');
  });

  it("cleans French copy inside full HTML using the selected pack", () => {
    const html = '<!DOCTYPE html><html><body><a href="/offre">Cliquez ici</a> — offre limitée!!!</body></html>';
    const result = cleanCreative(html, true, "fr");
    expect(result.text).toContain('href="/offre"');
    expect(result.text).toMatch(/Voir les détails/);
    expect(result.text).toMatch(/offre actuelle/);
    expect(result.after.language).toBe("fr");
  });

  it("detects from visible HTML copy, not scripts, styles or attributes", () => {
    const html =
      '<!DOCTYPE html><html lang="en"><head><title>English offer</title><style>.click{display:block}</style><script>const copy="CLICK HERE";</script></head><body data-copy="click here"><p>Cliquez ici — offre limitée!</p></body></html>';
    const visible = extractHtmlText(html);
    const resolution = resolveSpamLanguage(visible, "auto");
    expect(resolution.code).toBe("fr");
    expect(visible).not.toContain("CLICK HERE");
    expect(visible).not.toContain("English offer");
  });

  it("ignores hidden copy when auto-detecting", () => {
    const html =
      '<div hidden>Click here — limited time offer!</div><p>Klicka här — begränsad tid!</p>';
    const resolution = resolveSpamLanguage(extractHtmlText(html), "auto");
    expect(resolution.code).toBe("sv");
  });

  it("uses the auto-detected language for HTML cleaning", () => {
    const html =
      '<!DOCTYPE html><html><body><a href="/offre">Cliquez ici</a> — offre limitée!!!</body></html>';
    const resolution = resolveSpamLanguage(extractHtmlText(html), "auto");
    const result = cleanCreative(html, true, resolution.code);
    expect(result.before.language).toBe("fr");
    expect(result.text).toMatch(/Voir les détails/);
    expect(result.text).toMatch(/offre actuelle/);
  });

  it("reports the score change for the visible text", () => {
    const html = "<p>URGENT!!! Dear friend, act now — 100% guaranteed!!!</p>";
    const result = cleanCreative(html, true);
    expect(result.after.score).toBeLessThan(result.before.score);
  });
});
