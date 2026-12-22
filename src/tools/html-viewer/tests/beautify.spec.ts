import { describe, expect, it } from "vitest";
import { beautifyHtml, looksLikeHtml, minifyHtml } from "../engine/beautify";

describe("HTML beautifier", () => {
  it("indents nested elements", () => {
    const output = beautifyHtml("<div><p>hi</p><ul><li>a</li></ul></div>");
    const lines = output.split("\n");
    expect(lines[0]).toBe("<div>");
    expect(lines[1]).toBe("  <p>hi</p>");
    expect(lines[2]).toBe("  <ul>");
    expect(lines[3]).toBe("    <li>a</li>");
    expect(lines[4]).toBe("  </ul>");
    expect(lines[5]).toBe("</div>");
  });

  it("is idempotent", () => {
    const messy =
      '<div class="a"><p>Hello <b>world</b>!</p><section><ul><li>one</li><li>two</li></ul></section></div>';
    const once = beautifyHtml(messy);
    expect(beautifyHtml(once)).toBe(once);
  });

  it("preserves script content verbatim", () => {
    const output = beautifyHtml(
      '<div><script>if(a<b){console.log("x");}</script></div>',
    );
    expect(output).toContain('if(a<b){console.log("x");}');
    expect(output).not.toContain("if(a < b)");
  });

  it("preserves comments and void tags", () => {
    const output = beautifyHtml('<div><!-- note --><br><img src="x.png"></div>');
    expect(output).toContain("<!-- note -->");
    expect(output).toContain("<br>");
    expect(output).toContain('<img src="x.png">');
  });

  it("keeps inline elements attached to their text (one line)", () => {
    const output = beautifyHtml("<p>Hello <b>brave</b> new world</p>");
    const lines = output.split("\n");
    // Prettier-style: text + inline tags stay on the element's line.
    expect(lines).toHaveLength(1);
    expect(lines[0]).toBe("<p>Hello <b>brave</b> new world</p>");
  });

  it("loses no tags or text (stripped equality)", () => {
    const source =
      '<html><head><meta charset="utf-8"><title>T</title></head><body><h1>A</h1><p>B <a href="#">c</a></p><table><tr><td>d</td></tr></table></body></html>';
    const strip = (s: string) => s.replace(/\s+/g, "").toLowerCase();
    expect(strip(beautifyHtml(source))).toBe(strip(source));
  });

  it("handles unterminated tags without crashing", () => {
    expect(beautifyHtml('<div>ok <span class="x')).toContain("<span");
  });
});

describe("HTML minifier", () => {
  it("collapses whitespace between tags and drops comments", () => {
    const output = minifyHtml(
      "<div>\n  <p>hello</p>\n  <!-- secret note -->\n  <b>world</b>\n</div>",
    );
    expect(output).toBe("<div><p>hello</p><b>world</b></div>");
  });
  it("keeps script content intact", () => {
    const output = minifyHtml("<div><script>var a = 1 < 2;</script></div>");
    expect(output).toContain("var a = 1 < 2;");
  });
});

describe("looksLikeHtml", () => {
  it("detects markup", () => {
    expect(looksLikeHtml("<div>x</div>")).toBe(true);
    expect(looksLikeHtml("<!-- comment -->")).toBe(true);
    expect(looksLikeHtml("just plain text")).toBe(false);
  });
});
