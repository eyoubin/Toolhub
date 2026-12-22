import { describe, expect, it } from "vitest";
import {
  inspectSocialUrl,
  MAX_URL_LENGTH,
  SHORT_LINK_WARNING,
  type SocialUrlInspection,
} from "../engine";

const X_LABEL = "X (Twitter)";

describe("inspectSocialUrl input handling", () => {
  it("rejects empty and whitespace-only input", () => {
    const expected: SocialUrlInspection = {
      ok: false,
      kind: "empty-input",
      message: "Paste a social post URL to inspect.",
    };
    expect(inspectSocialUrl("")).toEqual(expected);
    expect(inspectSocialUrl("   \n\t  ")).toEqual(expected);
  });

  it("rejects input over the 2,048 character cap", () => {
    const over = `https://x.com/a/status/1?${"a".repeat(MAX_URL_LENGTH)}`;
    expect(over.length).toBeGreaterThan(MAX_URL_LENGTH);
    expect(inspectSocialUrl(over)).toEqual({
      ok: false,
      kind: "too-long",
      message: "URL is too long. The maximum is 2,048 characters.",
    });
    expect(inspectSocialUrl("a".repeat(2049))).toMatchObject({
      ok: false,
      kind: "too-long",
    });
  });

  it("rejects malformed URLs", () => {
    expect(inspectSocialUrl("https://")).toEqual({
      ok: false,
      kind: "invalid-url",
      message: "That does not look like a valid URL. Check the link and try again.",
    });
    expect(inspectSocialUrl("not a url")).toMatchObject({
      ok: false,
      kind: "invalid-url",
    });
    expect(inspectSocialUrl("https://exa mple.com/status/1")).toMatchObject({
      ok: false,
      kind: "invalid-url",
    });
  });

  it("rejects non-http schemes such as javascript:, data: and ftp:", () => {
    expect(inspectSocialUrl("javascript:alert(1)")).toEqual({
      ok: false,
      kind: "invalid-url",
      message:
        'Unsupported URL scheme "javascript". Only http and https links can be inspected.',
    });
    expect(inspectSocialUrl("data:text/html,<h1>x</h1>")).toMatchObject({
      ok: false,
      kind: "invalid-url",
    });
    expect(inspectSocialUrl("ftp://x.com/a/status/1")).toMatchObject({
      ok: false,
      kind: "invalid-url",
    });
  });

  it("reports unsupported hosts with the supported platform list", () => {
    expect(inspectSocialUrl("https://example.com/status/123")).toEqual({
      ok: false,
      kind: "unsupported-host",
      message:
        'Unsupported host "example.com". Supported platforms: X/Twitter, YouTube, Instagram, Facebook, and TikTok.',
    });
  });

  it("reports recognized hosts with unsupported paths as not-a-post-url", () => {
    for (const input of [
      "https://x.com/home",
      "https://www.youtube.com/",
      "https://www.youtube.com/watch?t=10",
      "https://www.instagram.com/someuser/",
      "https://www.instagram.com/p/abc/",
      "https://www.facebook.com/groups/123/posts/456",
      "https://www.tiktok.com/@user",
    ]) {
      expect(inspectSocialUrl(input), input).toMatchObject({
        ok: false,
        kind: "not-a-post-url",
      });
    }
  });

  it("adds https:// to scheme-less input and keeps the trimmed original", () => {
    expect(inspectSocialUrl("  x.com/jack/status/20  ")).toEqual({
      ok: true,
      platform: "x",
      platformLabel: X_LABEL,
      kind: "post",
      id: "20",
      handle: "jack",
      canonicalUrl: "https://x.com/jack/status/20",
      originalUrl: "x.com/jack/status/20",
      resolved: true,
      warnings: [],
    });
    expect(inspectSocialUrl("youtu.be/dQw4w9WgXcQ")).toEqual({
      ok: true,
      platform: "youtube",
      platformLabel: "YouTube",
      kind: "video",
      id: "dQw4w9WgXcQ",
      handle: null,
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      originalUrl: "youtu.be/dQw4w9WgXcQ",
      resolved: true,
      warnings: [],
    });
  });

  it("handles uppercase hosts and explicit ports", () => {
    expect(
      inspectSocialUrl("HTTPS://WWW.YOUTUBE.COM/watch?v=dQw4w9WgXcQ"),
    ).toMatchObject({
      ok: true,
      platform: "youtube",
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });
    expect(inspectSocialUrl("x.com:443/jack/status/20")).toMatchObject({
      ok: true,
      platform: "x",
      canonicalUrl: "https://x.com/jack/status/20",
    });
  });
});

describe("inspectSocialUrl X/Twitter", () => {
  it("canonicalizes a handle status link and warns about stripped query and hash", () => {
    expect(
      inspectSocialUrl("https://x.com/jack/status/20?s=20&t=abc#frag"),
    ).toEqual({
      ok: true,
      platform: "x",
      platformLabel: X_LABEL,
      kind: "post",
      id: "20",
      handle: "jack",
      canonicalUrl: "https://x.com/jack/status/20",
      originalUrl: "https://x.com/jack/status/20?s=20&t=abc#frag",
      resolved: true,
      warnings: [
        "Removed query parameters: s, t.",
        "Removed the URL hash from the canonical URL.",
      ],
    });
  });

  it("treats twitter.com and x.com as equivalent and keeps handle case", () => {
    const result = inspectSocialUrl(
      "https://twitter.com/Jack/status/1585341984679469056/video/1",
    );
    expect(result).toEqual({
      ok: true,
      platform: "x",
      platformLabel: X_LABEL,
      kind: "post",
      id: "1585341984679469056",
      handle: "Jack",
      canonicalUrl: "https://x.com/Jack/status/1585341984679469056",
      originalUrl:
        "https://twitter.com/Jack/status/1585341984679469056/video/1",
      resolved: true,
      warnings: [],
    });
  });

  it("handles /i/status, /i/web/status and /photo/1 without a handle", () => {
    expect(inspectSocialUrl("https://mobile.twitter.com/i/web/status/1234567890")).toEqual({
      ok: true,
      platform: "x",
      platformLabel: X_LABEL,
      kind: "post",
      id: "1234567890",
      handle: null,
      canonicalUrl: "https://x.com/i/status/1234567890",
      originalUrl: "https://mobile.twitter.com/i/web/status/1234567890",
      resolved: true,
      warnings: [],
    });
    expect(inspectSocialUrl("https://X.COM/i/status/42/photo/1")).toEqual({
      ok: true,
      platform: "x",
      platformLabel: X_LABEL,
      kind: "post",
      id: "42",
      handle: null,
      canonicalUrl: "https://x.com/i/status/42",
      originalUrl: "https://X.COM/i/status/42/photo/1",
      resolved: true,
      warnings: [],
    });
  });

  it("rejects invalid status IDs, handles and trailing suffixes", () => {
    for (const input of [
      "https://x.com/jack/status/abc",
      "https://x.com/jack/status/123456789012345678901",
      "https://x.com/jack/status/20/video/2",
      "https://x.com/averyveryverylonghandle/status/20",
    ]) {
      expect(inspectSocialUrl(input), input).toMatchObject({
        ok: false,
        kind: "not-a-post-url",
      });
    }
  });
});

describe("inspectSocialUrl YouTube", () => {
  it("canonicalizes youtu.be and strips tracking params with a warning", () => {
    expect(
      inspectSocialUrl("https://youtu.be/dQw4w9WgXcQ?si=abc&t=42"),
    ).toEqual({
      ok: true,
      platform: "youtube",
      platformLabel: "YouTube",
      kind: "video",
      id: "dQw4w9WgXcQ",
      handle: null,
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      originalUrl: "https://youtu.be/dQw4w9WgXcQ?si=abc&t=42",
      resolved: true,
      warnings: ["Removed query parameters: si, t."],
    });
    expect(inspectSocialUrl("https://www.youtu.be/dQw4w9WgXcQ")).toMatchObject({
      ok: true,
      platform: "youtube",
      kind: "video",
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      warnings: [],
    });
  });

  it("canonicalizes watch links and removes extra params", () => {
    expect(
      inspectSocialUrl(
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42&feature=share",
      ),
    ).toEqual({
      ok: true,
      platform: "youtube",
      platformLabel: "YouTube",
      kind: "video",
      id: "dQw4w9WgXcQ",
      handle: null,
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      originalUrl:
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42&feature=share",
      resolved: true,
      warnings: ["Removed query parameters: t, feature."],
    });
    expect(
      inspectSocialUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    ).toMatchObject({ ok: true, warnings: [] });
  });

  it("maps shorts, live, embed and v shapes to the right kinds", () => {
    const cases: Array<[string, string]> = [
      ["https://m.youtube.com/shorts/abcdefghijk", "short"],
      ["https://music.youtube.com/live/abcdefghijk", "live"],
      ["https://www.youtube.com/embed/abcdefghijk", "embed"],
      ["https://youtube.com/v/abcdefghijk", "embed"],
    ];
    for (const [input, kind] of cases) {
      expect(inspectSocialUrl(input), input).toMatchObject({
        ok: true,
        platform: "youtube",
        platformLabel: "YouTube",
        kind,
        id: "abcdefghijk",
        handle: null,
        canonicalUrl: "https://www.youtube.com/watch?v=abcdefghijk",
        originalUrl: input,
        resolved: true,
        warnings: [],
      });
    }
  });

  it("rejects invalid video IDs and missing v", () => {
    expect(inspectSocialUrl("https://www.youtube.com/shorts/short")).toMatchObject({
      ok: false,
      kind: "not-a-post-url",
    });
    expect(inspectSocialUrl("https://youtu.be/dQw4w9WgXcQ/extra")).toMatchObject({
      ok: false,
      kind: "not-a-post-url",
    });
    expect(
      inspectSocialUrl("https://www.youtube.com/watch?v=bad"),
    ).toMatchObject({ ok: false, kind: "not-a-post-url" });
  });
});

describe("inspectSocialUrl Instagram", () => {
  it("canonicalizes /p/ links and warns when igsh is stripped", () => {
    expect(
      inspectSocialUrl("https://www.instagram.com/p/CxYzAbCdEfG/?igsh=abc"),
    ).toEqual({
      ok: true,
      platform: "instagram",
      platformLabel: "Instagram",
      kind: "post",
      id: "CxYzAbCdEfG",
      handle: null,
      canonicalUrl: "https://www.instagram.com/p/CxYzAbCdEfG/",
      originalUrl: "https://www.instagram.com/p/CxYzAbCdEfG/?igsh=abc",
      resolved: true,
      warnings: ["Removed query parameters: igsh."],
    });
  });

  it("normalizes reel and reels to reel and keeps tv as tv", () => {
    expect(inspectSocialUrl("https://instagram.com/reel/C1234567890/")).toEqual({
      ok: true,
      platform: "instagram",
      platformLabel: "Instagram",
      kind: "reel",
      id: "C1234567890",
      handle: null,
      canonicalUrl: "https://www.instagram.com/reel/C1234567890/",
      originalUrl: "https://instagram.com/reel/C1234567890/",
      resolved: true,
      warnings: [],
    });
    expect(
      inspectSocialUrl(
        "https://m.instagram.com/reels/C1234567890?utm_source=ig_web",
      ),
    ).toEqual({
      ok: true,
      platform: "instagram",
      platformLabel: "Instagram",
      kind: "reel",
      id: "C1234567890",
      handle: null,
      canonicalUrl: "https://www.instagram.com/reel/C1234567890/",
      originalUrl: "https://m.instagram.com/reels/C1234567890?utm_source=ig_web",
      resolved: true,
      warnings: ["Removed query parameters: utm_source."],
    });
    expect(inspectSocialUrl("https://www.instagram.com/tv/C1234567890/")).toEqual({
      ok: true,
      platform: "instagram",
      platformLabel: "Instagram",
      kind: "tv",
      id: "C1234567890",
      handle: null,
      canonicalUrl: "https://www.instagram.com/tv/C1234567890/",
      originalUrl: "https://www.instagram.com/tv/C1234567890/",
      resolved: true,
      warnings: [],
    });
  });
});

describe("inspectSocialUrl Facebook", () => {
  it("canonicalizes /watch with v query and strips tracking params", () => {
    expect(
      inspectSocialUrl(
        "https://www.facebook.com/watch/?v=1234567890&fbclid=xyz",
      ),
    ).toEqual({
      ok: true,
      platform: "facebook",
      platformLabel: "Facebook",
      kind: "watch",
      id: "1234567890",
      handle: null,
      canonicalUrl: "https://www.facebook.com/watch/?v=1234567890",
      originalUrl:
        "https://www.facebook.com/watch/?v=1234567890&fbclid=xyz",
      resolved: true,
      warnings: ["Removed query parameters: fbclid."],
    });
    expect(inspectSocialUrl("https://www.facebook.com/watch?v=1234567890")).toEqual({
      ok: true,
      platform: "facebook",
      platformLabel: "Facebook",
      kind: "watch",
      id: "1234567890",
      handle: null,
      canonicalUrl: "https://www.facebook.com/watch/?v=1234567890",
      originalUrl: "https://www.facebook.com/watch?v=1234567890",
      resolved: true,
      warnings: [],
    });
  });

  it("handles /watch/<digits> and /reel/<digits>", () => {
    expect(inspectSocialUrl("https://m.facebook.com/watch/9876543210")).toEqual({
      ok: true,
      platform: "facebook",
      platformLabel: "Facebook",
      kind: "watch",
      id: "9876543210",
      handle: null,
      canonicalUrl: "https://www.facebook.com/watch/?v=9876543210",
      originalUrl: "https://m.facebook.com/watch/9876543210",
      resolved: true,
      warnings: [],
    });
    expect(
      inspectSocialUrl("https://www.facebook.com/reel/5551234?ref=share"),
    ).toEqual({
      ok: true,
      platform: "facebook",
      platformLabel: "Facebook",
      kind: "reel",
      id: "5551234",
      handle: null,
      canonicalUrl: "https://www.facebook.com/reel/5551234/",
      originalUrl: "https://www.facebook.com/reel/5551234?ref=share",
      resolved: true,
      warnings: ["Removed query parameters: ref."],
    });
  });

  it("canonicalizes /videos and nested /<page>/videos to watch", () => {
    expect(inspectSocialUrl("https://www.facebook.com/videos/7777777")).toEqual({
      ok: true,
      platform: "facebook",
      platformLabel: "Facebook",
      kind: "video",
      id: "7777777",
      handle: null,
      canonicalUrl: "https://www.facebook.com/watch/?v=7777777",
      originalUrl: "https://www.facebook.com/videos/7777777",
      resolved: true,
      warnings: [],
    });
    expect(
      inspectSocialUrl("https://web.facebook.com/SomePage/videos/8888888"),
    ).toEqual({
      ok: true,
      platform: "facebook",
      platformLabel: "Facebook",
      kind: "video",
      id: "8888888",
      handle: null,
      canonicalUrl: "https://www.facebook.com/watch/?v=8888888",
      originalUrl: "https://web.facebook.com/SomePage/videos/8888888",
      resolved: true,
      warnings: [],
    });
  });

  it("canonicalizes /video.php?v= and keeps extra-param warnings", () => {
    expect(
      inspectSocialUrl("https://www.facebook.com/video.php?v=9999999&t=12"),
    ).toEqual({
      ok: true,
      platform: "facebook",
      platformLabel: "Facebook",
      kind: "video",
      id: "9999999",
      handle: null,
      canonicalUrl: "https://www.facebook.com/watch/?v=9999999",
      originalUrl: "https://www.facebook.com/video.php?v=9999999&t=12",
      resolved: true,
      warnings: ["Removed query parameters: t."],
    });
  });

  it("marks /share links as unresolved short links", () => {
    expect(
      inspectSocialUrl(
        "https://www.facebook.com/share/v/AbCdEf123/?mibextid=abc",
      ),
    ).toEqual({
      ok: true,
      platform: "facebook",
      platformLabel: "Facebook",
      kind: "short-link",
      id: "AbCdEf123",
      handle: null,
      canonicalUrl: "https://www.facebook.com/share/v/AbCdEf123",
      originalUrl:
        "https://www.facebook.com/share/v/AbCdEf123/?mibextid=abc",
      resolved: false,
      warnings: [
        SHORT_LINK_WARNING,
        "Removed query parameters: mibextid.",
      ],
    });
  });

  it("marks fb.watch links as unresolved short links", () => {
    expect(inspectSocialUrl("https://fb.watch/abc123XYZ/")).toEqual({
      ok: true,
      platform: "facebook",
      platformLabel: "Facebook",
      kind: "short-link",
      id: "abc123XYZ",
      handle: null,
      canonicalUrl: "https://fb.watch/abc123XYZ",
      originalUrl: "https://fb.watch/abc123XYZ/",
      resolved: false,
      warnings: [SHORT_LINK_WARNING],
    });
    expect(inspectSocialUrl("https://fb.watch/")).toMatchObject({
      ok: false,
      kind: "not-a-post-url",
    });
  });
});

describe("inspectSocialUrl TikTok", () => {
  it("canonicalizes @handle/video links and strips query params", () => {
    expect(
      inspectSocialUrl(
        "https://www.tiktok.com/@creator.name/video/7234567890123456789?is_from_webapp=1&sender_device=pc",
      ),
    ).toEqual({
      ok: true,
      platform: "tiktok",
      platformLabel: "TikTok",
      kind: "video",
      id: "7234567890123456789",
      handle: "creator.name",
      canonicalUrl:
        "https://www.tiktok.com/@creator.name/video/7234567890123456789",
      originalUrl:
        "https://www.tiktok.com/@creator.name/video/7234567890123456789?is_from_webapp=1&sender_device=pc",
      resolved: true,
      warnings: [
        "Removed query parameters: is_from_webapp, sender_device.",
      ],
    });
  });

  it("normalizes m.tiktok.com video links to www", () => {
    expect(
      inspectSocialUrl(
        "https://m.tiktok.com/@user_1/video/7000000000000000001",
      ),
    ).toEqual({
      ok: true,
      platform: "tiktok",
      platformLabel: "TikTok",
      kind: "video",
      id: "7000000000000000001",
      handle: "user_1",
      canonicalUrl:
        "https://www.tiktok.com/@user_1/video/7000000000000000001",
      originalUrl:
        "https://m.tiktok.com/@user_1/video/7000000000000000001",
      resolved: true,
      warnings: [],
    });
  });

  it("marks vm., vt. and /t/ links as unresolved short links", () => {
    expect(
      inspectSocialUrl("https://vm.tiktok.com/ZMabc123/?k=1"),
    ).toEqual({
      ok: true,
      platform: "tiktok",
      platformLabel: "TikTok",
      kind: "short-link",
      id: "ZMabc123",
      handle: null,
      canonicalUrl: "https://vm.tiktok.com/ZMabc123",
      originalUrl: "https://vm.tiktok.com/ZMabc123/?k=1",
      resolved: false,
      warnings: [SHORT_LINK_WARNING, "Removed query parameters: k."],
    });
    expect(inspectSocialUrl("https://vt.tiktok.com/ZSxyz789/")).toEqual({
      ok: true,
      platform: "tiktok",
      platformLabel: "TikTok",
      kind: "short-link",
      id: "ZSxyz789",
      handle: null,
      canonicalUrl: "https://vt.tiktok.com/ZSxyz789",
      originalUrl: "https://vt.tiktok.com/ZSxyz789/",
      resolved: false,
      warnings: [SHORT_LINK_WARNING],
    });
    expect(
      inspectSocialUrl("https://www.tiktok.com/t/ZTabc123/"),
    ).toEqual({
      ok: true,
      platform: "tiktok",
      platformLabel: "TikTok",
      kind: "short-link",
      id: "ZTabc123",
      handle: null,
      canonicalUrl: "https://www.tiktok.com/t/ZTabc123",
      originalUrl: "https://www.tiktok.com/t/ZTabc123/",
      resolved: false,
      warnings: [SHORT_LINK_WARNING],
    });
  });

  it("rejects invalid TikTok video shapes", () => {
    expect(
      inspectSocialUrl("https://www.tiktok.com/@user/video/notdigits"),
    ).toMatchObject({ ok: false, kind: "not-a-post-url" });
    expect(inspectSocialUrl("https://vm.tiktok.com/")).toMatchObject({
      ok: false,
      kind: "not-a-post-url",
    });
  });
});
