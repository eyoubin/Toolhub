import { describe, expect, it } from "vitest";
import { MAX_SVG_BYTES, optimizeSvg, svgToDataUri } from "../engine";

const encoder = new TextEncoder();

const SIMPLE_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50">\n` +
  `  <!-- a comment that can be dropped -->\n` +
  `  <rect x="10" y="10" width="80" height="30" fill="#ff0000" />\n` +
  `</svg>`;

describe("optimizeSvg basic behavior", () => {
  it("returns ok with valid svg output", async () => {
    const result = await optimizeSvg(SIMPLE_SVG);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.output).toMatch(/^<svg[\s>]/);
    expect(result.output).toContain("</svg>");
    expect(result.output).toContain('xmlns="http://www.w3.org/2000/svg"');
  });

  it("preserves the viewBox attribute", async () => {
    const result = await optimizeSvg(SIMPLE_SVG);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.output).toContain('viewBox="0 0 100 50"');
  });

  it("reduces bytes for a whitespace heavy document", async () => {
    const result = await optimizeSvg(SIMPLE_SVG);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.optimizedBytes).toBeLessThan(result.originalBytes);
  });
});

describe("optimizeSvg sanitize reporting", () => {
  it("removes script elements and reports them", async () => {
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>alert(1)</script><rect width="10" height="10" /></svg>`;

    const result = await optimizeSvg(source);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.output.toLowerCase()).not.toContain("<script");
    expect(result.removed.join(" | ")).toMatch(/script element removed/);
  });

  it("removes onload handlers and reports them", async () => {
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="alert(1)"><rect width="10" height="10" /></svg>`;

    const result = await optimizeSvg(source);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.output.toLowerCase()).not.toContain("onload");
    expect(result.removed.join(" | ")).toMatch(/event handler attribute removed/);
  });

  it("removes javascript hrefs and reports them", async () => {
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><a href="javascript:alert(1)"><rect width="10" height="10" /></a></svg>`;

    const result = await optimizeSvg(source);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.output.toLowerCase()).not.toContain("javascript:");
    expect(result.removed.join(" | ")).toMatch(/JavaScript URL removed/);
  });
});

describe("svgToDataUri", () => {
  it("builds an encoded svg data uri", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><text>a&b</text></svg>`;

    const uri = svgToDataUri(svg);

    expect(uri).toBe(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    expect(uri.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);
    expect(uri).toContain("%3Csvg");
    expect(uri).not.toContain("<svg");
  });
});

describe("optimizeSvg input validation", () => {
  it("rejects empty input", async () => {
    const result = await optimizeSvg("   ");

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/Enter SVG markup/);
  });

  it("rejects a non-svg root element", async () => {
    const result = await optimizeSvg("<div><span>hello</span></div>");

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/<svg>/);
  });

  it("rejects malformed xml input", async () => {
    const result = await optimizeSvg('<svg><rect width="10" height="10">');

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.length).toBeGreaterThan(0);
  });

  it("rejects input over MAX_SVG_BYTES before optimization", async () => {
    const oversized = "x".repeat(MAX_SVG_BYTES + 1);

    const result = await optimizeSvg(oversized);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/limit/);
    expect(result.error).toMatch(/bytes/);
    expect(result.error).not.toMatch(/SVGO/);
  });
});

describe("optimizeSvg byte statistics", () => {
  it("reports byte counts consistent with the output", async () => {
    const result = await optimizeSvg(SIMPLE_SVG);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const originalBytes = encoder.encode(SIMPLE_SVG).length;
    const outputBytes = encoder.encode(result.output).length;

    expect(result.originalBytes).toBe(originalBytes);
    expect(result.optimizedBytes).toBe(outputBytes);
    expect(result.savingsBytes).toBe(result.originalBytes - result.optimizedBytes);
    expect(result.savingsPercent).toBeCloseTo(
      (result.savingsBytes / result.originalBytes) * 100,
      6,
    );
    expect(result.savingsBytes).toBeGreaterThan(0);
  });
});
