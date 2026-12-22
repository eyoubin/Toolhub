// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import {
  extractSocialLinks,
  MAX_INPUT_BYTES,
  type ExtractedLink,
  type ExtractResult,
} from "../engine";

function expectSuccess(result: ExtractResult) {
  expect(result.state).toBe("success");
  if (result.state !== "success") throw new Error("expected success");
  return result;
}

describe("extractSocialLinks input states", () => {
  it("returns empty-input for blank input", () => {
    expect(extractSocialLinks("")).toEqual({ state: "empty-input" });
    expect(extractSocialLinks("   \n\t ")).toEqual({ state: "empty-input" });
  });

  it("returns too-large when the byte length exceeds an overridden maxBytes", () => {
    const result = extractSocialLinks("https://x.com/jack/status/20", {
      maxBytes: 10,
    });
    expect(result.state).toBe("too-large");
    if (result.state !== "too-large") throw new Error("expected too-large");
    expect(result.maxBytes).toBe(10);
    expect(result.byteLength).toBeGreaterThan(10);
  });

  it("returns too-large for a string larger than 2 MB", () => {
    const input = "a".repeat(MAX_INPUT_BYTES + 1);
    const result = extractSocialLinks(input);
    expect(result.state).toBe("too-large");
    if (result.state !== "too-large") throw new Error("expected too-large");
    expect(result.maxBytes).toBe(MAX_INPUT_BYTES);
    expect(result.byteLength).toBe(MAX_INPUT_BYTES + 1);
  });

  it("returns no-links when the input contains no URLs", () => {
    const result = extractSocialLinks("Just some words without any links here.");
    expect(result).toEqual({
      state: "no-links",
      message: "No links were found in the input.",
    });
  });

  it("returns no-links with a count when only other links exist and includeAll is false", () => {
    const result = extractSocialLinks(
      "https://example.com/a and https://example.org/b",
    );
    expect(result.state).toBe("no-links");
    if (result.state !== "no-links") throw new Error("expected no-links");
    expect(result.message).toContain("No supported social links were found.");
    expect(result.message).toContain("2 other link(s)");
    expect(result.message).toContain("ignored");
  });
});

describe("extractSocialLinks text extraction", () => {
  it("extracts mixed social links from plain text and excludes other links by default", () => {
    const input = [
      "Watch https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "then https://x.com/jack/status/20",
      "and https://www.instagram.com/reel/AbCdE12345/",
      "plus https://www.facebook.com/watch/?v=123456789",
      "and https://www.tiktok.com/@maker/video/1234567890",
      "and docs at https://example.com/docs.",
    ].join(" ");
    const result = expectSuccess(extractSocialLinks(input));
    expect(result.links).toHaveLength(5);
    expect(result.totalFound).toBe(5);
    expect(result.shown).toBe(5);
    expect(result.truncated).toBe(false);
    expect(result.supportedCount).toBe(5);
    expect(result.otherCount).toBe(1);
    expect(result.warnings).toEqual([]);
    expect(result.links.map((link) => link.platform).sort()).toEqual([
      "facebook",
      "instagram",
      "tiktok",
      "x",
      "youtube",
    ]);
    for (const link of result.links) {
      expect(link.occurrences).toBe(1);
      expect(link.resolved).toBe(true);
    }
  });

  it("deduplicates x.com and twitter.com variants into one canonical link with occurrences", () => {
    const input = [
      "https://x.com/jack/status/20",
      "https://twitter.com/jack/status/20",
      "https://mobile.twitter.com/jack/status/20?lang=en",
    ].join(" ");
    const result = expectSuccess(extractSocialLinks(input));
    expect(result.links).toHaveLength(1);
    expect(result.supportedCount).toBe(1);
    const link = result.links[0] as ExtractedLink;
    expect(link.platform).toBe("x");
    expect(link.canonicalUrl).toBe("https://x.com/jack/status/20");
    expect(link.originalUrl).toBe("https://x.com/jack/status/20");
    expect(link.handle).toBe("jack");
    expect(link.id).toBe("20");
    expect(link.occurrences).toBe(3);
  });

  it("trims trailing punctuation from scanned URLs", () => {
    const input =
      "Links: https://x.com/jack/status/20, https://youtu.be/dQw4w9WgXcQ; and https://www.tiktok.com/@maker/video/1234567890!";
    const result = expectSuccess(extractSocialLinks(input));
    expect(result.links).toHaveLength(3);
    expect(result.links.map((link) => link.canonicalUrl)).toEqual([
      "https://x.com/jack/status/20",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://www.tiktok.com/@maker/video/1234567890",
    ]);
    for (const link of result.links) {
      expect(link.occurrences).toBe(1);
    }
  });

  it("trims a closing parenthesis around a URL", () => {
    const result = expectSuccess(
      extractSocialLinks(
        "See (https://www.instagram.com/reel/AbCdE12345/).",
      ),
    );
    expect(result.links).toHaveLength(1);
    const link = result.links[0] as ExtractedLink;
    expect(link.platform).toBe("instagram");
    expect(link.kind).toBe("reel");
    expect(link.canonicalUrl).toBe(
      "https://www.instagram.com/reel/AbCdE12345/",
    );
    expect(link.occurrences).toBe(1);
  });
});

describe("extractSocialLinks HTML extraction", () => {
  it("reads http anchors, decodes HTML entities, and ignores relative and unsafe anchors", () => {
    const html =
      "<html><body>" +
      '<a href="https://x.com/jack/status/20">X post</a>' +
      '<a href="https://www.youtube.com/watch?v=dQw4w9WgXcQ&amp;t=42">Video</a>' +
      '<a href="/relative/path">Root relative</a>' +
      '<a href="page.html">Page relative</a>' +
      '<a href="#section">Hash</a>' +
      '<a href="javascript:alert(1)">Script</a>' +
      '<a href="mailto:person@example.com">Mail</a>' +
      "</body></html>";
    const result = expectSuccess(extractSocialLinks(html, { includeAll: true }));
    expect(result.links).toHaveLength(2);
    expect(result.supportedCount).toBe(2);
    expect(result.otherCount).toBe(0);
    expect(result.links.map((link) => link.platform).sort()).toEqual([
      "x",
      "youtube",
    ]);
    for (const link of result.links) {
      expect(link.occurrences).toBe(1);
    }
    const x = result.links.find((link) => link.platform === "x") as ExtractedLink;
    expect(x.canonicalUrl).toBe("https://x.com/jack/status/20");
    const youtube = result.links.find(
      (link) => link.platform === "youtube",
    ) as ExtractedLink;
    expect(youtube.canonicalUrl).toBe(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    );
    expect(youtube.id).toBe("dQw4w9WgXcQ");
  });

  it("ignores relative anchors even when includeAll is true", () => {
    const html =
      "<div>" +
      '<a href="/docs">Docs</a>' +
      '<a href="docs/intro.html">Intro</a>' +
      '<a href="#top">Top</a>' +
      "</div>";
    const result = extractSocialLinks(html, { includeAll: true });
    expect(result).toEqual({
      state: "no-links",
      message: "No links were found in the input.",
    });
  });
});

describe("extractSocialLinks includeAll and other links", () => {
  const input =
    "Social https://x.com/jack/status/20 and docs https://example.org/docs?q=1";

  it("keeps only supported social links when includeAll is false", () => {
    const result = expectSuccess(extractSocialLinks(input));
    expect(result.links).toHaveLength(1);
    expect(result.totalFound).toBe(1);
    expect(result.supportedCount).toBe(1);
    expect(result.otherCount).toBe(1);
    expect(result.links[0]?.platform).toBe("x");
  });

  it("includes other URLs when includeAll is true", () => {
    const result = expectSuccess(extractSocialLinks(input, { includeAll: true }));
    expect(result.links).toHaveLength(2);
    expect(result.totalFound).toBe(2);
    expect(result.supportedCount).toBe(1);
    expect(result.otherCount).toBe(1);
    const other = result.links.find((link) => link.platform === "other");
    expect(other).toMatchObject({
      platform: "other",
      platformLabel: "Other link",
      kind: "link",
      id: null,
      handle: null,
      canonicalUrl: "https://example.org/docs?q=1",
      originalUrl: "https://example.org/docs?q=1",
      resolved: true,
      occurrences: 1,
    });
  });
});

describe("extractSocialLinks caps and short links", () => {
  it("truncates at maxLinks with total and a warning", () => {
    const input = [
      "https://x.com/a/status/1",
      "https://youtu.be/dQw4w9WgXcQ",
      "https://www.instagram.com/reel/AbCdE12345/",
      "https://www.tiktok.com/@maker/video/1234567890",
    ].join(" ");
    const result = expectSuccess(
      extractSocialLinks(input, { maxLinks: 2 }),
    );
    expect(result.links).toHaveLength(2);
    expect(result.totalFound).toBe(4);
    expect(result.shown).toBe(2);
    expect(result.truncated).toBe(true);
    expect(result.supportedCount).toBe(4);
    expect(result.warnings).toEqual(["Showing first 2 of 4 links."]);
  });

  it("marks fb.watch and vm.tiktok.com short links as unresolved", () => {
    const input =
      "https://fb.watch/abc123/ and https://vm.tiktok.com/ZMabc123/";
    const result = expectSuccess(extractSocialLinks(input));
    expect(result.links).toHaveLength(2);
    const facebook = result.links.find(
      (link) => link.platform === "facebook",
    ) as ExtractedLink;
    expect(facebook).toMatchObject({
      platform: "facebook",
      platformLabel: "Facebook",
      kind: "short-link",
      canonicalUrl: "https://fb.watch/abc123/",
      originalUrl: "https://fb.watch/abc123/",
      resolved: false,
      occurrences: 1,
    });
    expect(facebook.id).toBe("abc123");
    const tiktok = result.links.find(
      (link) => link.platform === "tiktok",
    ) as ExtractedLink;
    expect(tiktok).toMatchObject({
      platform: "tiktok",
      platformLabel: "TikTok",
      kind: "short-link",
      id: null,
      handle: null,
      canonicalUrl: "https://vm.tiktok.com/ZMabc123/",
      originalUrl: "https://vm.tiktok.com/ZMabc123/",
      resolved: false,
      occurrences: 1,
    });
  });
});

describe("extractSocialLinks canonical URLs per platform", () => {
  const cases: Array<{
    label: string;
    input: string;
    expected: Partial<ExtractedLink>;
  }> = [
    {
      label: "X post with handle",
      input: "https://twitter.com/Jack/status/1234567890123456789?s=20",
      expected: {
        platform: "x",
        platformLabel: "X",
        kind: "post",
        id: "1234567890123456789",
        handle: "Jack",
        canonicalUrl: "https://x.com/Jack/status/1234567890123456789",
        resolved: true,
      },
    },
    {
      label: "X i status link",
      input: "https://x.com/i/web/status/42",
      expected: {
        platform: "x",
        platformLabel: "X",
        kind: "post",
        id: "42",
        handle: null,
        canonicalUrl: "https://x.com/i/status/42",
        resolved: true,
      },
    },
    {
      label: "YouTube watch",
      input: "https://m.youtube.com/watch?v=dQw4w9WgXcQ&feature=share",
      expected: {
        platform: "youtube",
        platformLabel: "YouTube",
        kind: "video",
        id: "dQw4w9WgXcQ",
        handle: null,
        canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        resolved: true,
      },
    },
    {
      label: "YouTube shorts",
      input: "https://www.youtube.com/shorts/abcdefghijk",
      expected: {
        platform: "youtube",
        platformLabel: "YouTube",
        kind: "short",
        id: "abcdefghijk",
        canonicalUrl: "https://www.youtube.com/watch?v=abcdefghijk",
        resolved: true,
      },
    },
    {
      label: "YouTube youtu.be",
      input: "https://youtu.be/dQw4w9WgXcQ?t=10",
      expected: {
        platform: "youtube",
        platformLabel: "YouTube",
        kind: "video",
        id: "dQw4w9WgXcQ",
        canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        resolved: true,
      },
    },
    {
      label: "Instagram reel",
      input: "https://instagram.com/reels/ABCdef_12345/",
      expected: {
        platform: "instagram",
        platformLabel: "Instagram",
        kind: "reel",
        id: "ABCdef_12345",
        handle: null,
        canonicalUrl: "https://www.instagram.com/reel/ABCdef_12345/",
        resolved: true,
      },
    },
    {
      label: "Facebook watch",
      input: "https://m.facebook.com/watch?v=123456789",
      expected: {
        platform: "facebook",
        platformLabel: "Facebook",
        kind: "video",
        id: "123456789",
        canonicalUrl: "https://www.facebook.com/watch/?v=123456789",
        resolved: true,
      },
    },
    {
      label: "Facebook reel",
      input: "https://www.facebook.com/reel/987654321/",
      expected: {
        platform: "facebook",
        platformLabel: "Facebook",
        kind: "video",
        id: "987654321",
        canonicalUrl: "https://www.facebook.com/reel/987654321/",
        resolved: true,
      },
    },
    {
      label: "TikTok video",
      input:
        "https://m.tiktok.com/@creator.name/video/111222333444?is_from_webapp=1",
      expected: {
        platform: "tiktok",
        platformLabel: "TikTok",
        kind: "video",
        id: "111222333444",
        handle: "creator.name",
        canonicalUrl: "https://www.tiktok.com/@creator.name/video/111222333444",
        resolved: true,
      },
    },
  ];

  for (const testCase of cases) {
    it("canonicalizes " + testCase.label, () => {
      const result = expectSuccess(extractSocialLinks(testCase.input));
      expect(result.links).toHaveLength(1);
      const link = result.links[0] as ExtractedLink;
      expect(link).toMatchObject(testCase.expected);
      expect(link.occurrences).toBe(1);
      expect(link.originalUrl).toBe(testCase.input);
    });
  }
});