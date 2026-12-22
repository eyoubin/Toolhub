import { describe, expect, it } from "vitest";
import {
  buildPreviewSrcDoc,
  PREVIEW_CONTENT_SECURITY_POLICY,
  PREVIEW_IFRAME_SANDBOX,
  serializePreviewDocument,
} from "../engine/preview";

function cspIndex(doc: string): number {
  return doc.indexOf('http-equiv="Content-Security-Policy"');
}

describe("buildPreviewSrcDoc", () => {
  it("wraps fragments in a full document with the zoom style", () => {
    const doc = buildPreviewSrcDoc("<p>hi</p>", 100, false);
    expect(doc).toContain("<!DOCTYPE html>");
    expect(doc).toContain("<p>hi</p>");
    expect(doc).toContain("html{zoom:100%}");
    expect(doc).not.toContain("contenteditable");
  });

  it("injects CSP first in an existing head, before untrusted resources", () => {
    const doc = buildPreviewSrcDoc(
      '<html><head><script src="https://evil.example/x.js"></script><title>T</title></head><body>x</body></html>',
      150,
      false,
    );
    expect(cspIndex(doc)).toBeGreaterThan(-1);
    expect(cspIndex(doc)).toBeLessThan(doc.indexOf("<script"));
    expect(doc).toContain("html{zoom:150%}");
  });

  it("handles full documents without a head", () => {
    const doc = buildPreviewSrcDoc("<html><body>x</body></html>", 80, false);
    expect(doc).toContain('<head><meta http-equiv="Content-Security-Policy"');
    expect(doc).toContain("html{zoom:80%}");
    expect(doc).toContain("<body>x</body>");
  });

  it("adds contenteditable to fragments in edit mode", () => {
    const doc = buildPreviewSrcDoc("<p>hi</p>", 100, true);
    expect(doc).toContain('body contenteditable="true"');
    expect(doc).toContain("*:hover{outline");
  });

  it("adds contenteditable to the body of full documents in edit mode", () => {
    const withHead = buildPreviewSrcDoc(
      "<html><body><p>x</p></body></html>",
      100,
      true,
    );
    expect(withHead).toContain('<body contenteditable="true">');
    const plain = buildPreviewSrcDoc(
      "<html><head></head><body><p>x</p></body></html>",
      100,
      true,
    );
    expect(plain).toContain('<body contenteditable="true">');
  });

  it("clamps zoom to 25–300", () => {
    expect(buildPreviewSrcDoc("<p>x</p>", 10, false)).toContain("zoom:25%");
    expect(buildPreviewSrcDoc("<p>x</p>", 999, false)).toContain("zoom:300%");
  });

  it("blocks scripts and inline event handlers from executing", () => {
    const doc = buildPreviewSrcDoc(
      '<script>parent.pwned=true</script><img src="data:image/gif;base64,R0lG" onerror="parent.pwned=true">',
      100,
      false,
    );
    expect(doc).toContain("<script>parent.pwned=true</script>");
    expect(doc).toContain('onerror="parent.pwned=true"');
    expect(PREVIEW_CONTENT_SECURITY_POLICY).toContain("script-src 'none'");
    expect(PREVIEW_IFRAME_SANDBOX.split(/\s+/)).not.toContain("allow-scripts");
  });

  it("blocks remote resources, requests, nested frames, forms, and base URL changes", () => {
    const doc = buildPreviewSrcDoc(
      [
        '<base href="https://evil.example/">',
        '<img src="https://evil.example/pixel">',
        '<link rel="stylesheet" href="https://evil.example/style.css">',
        '<iframe src="https://evil.example/"></iframe>',
      ].join(""),
      100,
      false,
    );
    expect(cspIndex(doc)).toBeGreaterThan(-1);
    expect(PREVIEW_CONTENT_SECURITY_POLICY).toContain("default-src 'none'");
    expect(PREVIEW_CONTENT_SECURITY_POLICY).toContain("connect-src 'none'");
    expect(PREVIEW_CONTENT_SECURITY_POLICY).toContain("frame-src 'none'");
    expect(PREVIEW_CONTENT_SECURITY_POLICY).toContain("form-action 'none'");
    expect(PREVIEW_CONTENT_SECURITY_POLICY).toContain("base-uri 'none'");
    expect(PREVIEW_CONTENT_SECURITY_POLICY).toContain("img-src data: blob:");
    expect(PREVIEW_CONTENT_SECURITY_POLICY).not.toMatch(/img-src[^;]*https?:/);
  });

  it("does not grant popup or top-navigation sandbox permissions", () => {
    const tokens = PREVIEW_IFRAME_SANDBOX.split(/\s+/);
    expect(tokens).toEqual(["allow-same-origin"]);
    expect(tokens).not.toContain("allow-popups");
    expect(tokens).not.toContain("allow-top-navigation");
    expect(tokens).not.toContain("allow-forms");
  });
});

describe("serializePreviewDocument", () => {
  // DOMParser only exists in a browser/jsdom — run when available.
  it.runIf(typeof DOMParser !== "undefined")(
    "serializes fragments as body innerHTML",
    () => {
      const doc = new DOMParser().parseFromString(
        "<html><head></head><body><p>edited</p></body></html>",
        "text/html",
      );
      expect(serializePreviewDocument(doc, false)).toBe("<p>edited</p>");
    },
  );

  it.runIf(typeof DOMParser !== "undefined")(
    "serializes full documents with doctype",
    () => {
      const doc = new DOMParser().parseFromString(
        "<html><head><title>T</title></head><body><p>x</p></body></html>",
        "text/html",
      );
      const out = serializePreviewDocument(doc, true);
      expect(out).toContain("<!DOCTYPE html>");
      expect(out).toContain("<title>T</title>");
    },
  );
});
