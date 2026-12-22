import { describe, expect, it } from "vitest";
import { escapeHtml, markdownToHtml } from "../engine/markdown";

describe("markdownToHtml", () => {
  it("renders headings and paragraphs", () => {
    expect(markdownToHtml("# Title\n\nHello world")).toBe(
      "<h1>Title</h1>\n<p>Hello world</p>",
    );
  });

  it("renders inline emphasis, code, links and images", () => {
    const html = markdownToHtml(
      "**bold** and *em* and ~~gone~~ and `a<b`\n\n[site](https://example.com) ![logo](/logo.png)",
    );
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<em>em</em>");
    expect(html).toContain("<del>gone</del>");
    expect(html).toContain("<code>a&lt;b</code>");
    expect(html).toContain('<a href="https://example.com">site</a>');
    expect(html).toContain('<img src="/logo.png" alt="logo">');
  });

  it("escapes raw HTML so it is shown as text", () => {
    expect(markdownToHtml("<script>alert(1)</script>")).toBe(
      "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>",
    );
  });

  it("neutralises javascript: links", () => {
    expect(markdownToHtml("[x](javascript:alert(1))")).toContain('href="#"');
  });

  it("renders fenced code without formatting its contents", () => {
    const html = markdownToHtml("```js\nconst a = **1**;\n```");
    expect(html).toBe(
      '<pre><code class="language-js">const a = **1**;</code></pre>',
    );
  });

  it("renders unordered and ordered lists", () => {
    expect(markdownToHtml("- one\n- two")).toBe("<ul><li>one</li><li>two</li></ul>");
    expect(markdownToHtml("1. one\n2. two")).toBe("<ol><li>one</li><li>two</li></ol>");
  });

  it("renders blockquotes and horizontal rules", () => {
    expect(markdownToHtml("> quoted")).toBe("<blockquote><p>quoted</p></blockquote>");
    expect(markdownToHtml("---")).toBe("<hr>");
  });

  it("renders GFM tables with alignment", () => {
    const html = markdownToHtml("| a | b |\n|:--|--:|\n| 1 | 2 |");
    expect(html).toContain('<th style="text-align:left">a</th>');
    expect(html).toContain('<td style="text-align:right">2</td>');
  });

  it("does not treat a lone pipe line as a table", () => {
    expect(markdownToHtml("a | b")).toBe("<p>a | b</p>");
  });

  it("escapeHtml covers the five special characters", () => {
    expect(escapeHtml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&#39;");
  });
});
