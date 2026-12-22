import { describe, expect, it } from "vitest";
import {
  buildEmbed,
  escapeHtml,
  MAX_CAPTION_LENGTH,
  MAX_URL_LENGTH,
  type EmbedErrorKind,
  type EmbedResult,
} from "../engine";

function expectSuccess(result: EmbedResult) {
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(`Expected success but got ${result.kind}: ${result.message}`);
  }
  return result;
}

function expectError(input: string, kind: EmbedErrorKind) {
  const result = buildEmbed(input);
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.kind).toBe(kind);
    expect(result.message.length).toBeGreaterThan(0);
  }
  return result;
}

const YOUTUBE_ID = "dQw4w9WgXcQ";

describe("escapeHtml", () => {
  it("escapes ampersands, angle brackets, and quotes", () => {
    expect(escapeHtml(`<a href="x" title='y'>&z</a>`)).toBe(
      "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;z&lt;/a&gt;",
    );
  });

  it("escapes ampersands before introducing entities", () => {
    expect(escapeHtml("&amp;")).toBe("&amp;amp;");
  });
});

describe("YouTube snippets", () => {
  it("builds the exact default privacy-enhanced iframe", () => {
    const result = expectSuccess(
      buildEmbed(`https://www.youtube.com/watch?v=${YOUTUBE_ID}&t=42s`),
    );
    expect(result.platform).toBe("youtube");
    expect(result.platformLabel).toBe("YouTube");
    expect(result.kind).toBe("video");
    expect(result.id).toBe(YOUTUBE_ID);
    expect(result.handle).toBeNull();
    expect(result.canonicalUrl).toBe(
      `https://www.youtube.com/watch?v=${YOUTUBE_ID}`,
    );
    expect(result.code).toBe(
      `<iframe width="560" height="315" src="https://www.youtube-nocookie.com/embed/${YOUTUBE_ID}" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`,
    );
  });

  it("switches to the standard youtube.com host when privacy-enhanced is false", () => {
    const result = expectSuccess(
      buildEmbed(`https://youtu.be/${YOUTUBE_ID}`, {
        youtubePrivacyEnhanced: false,
      }),
    );
    expect(result.code).toContain(
      `src="https://www.youtube.com/embed/${YOUTUBE_ID}"`,
    );
    expect(result.code).not.toContain("youtube-nocookie.com");
  });

  it("parses shorts, live, embed, and youtu.be links to the watch canonical", () => {
    const shorts = expectSuccess(
      buildEmbed(`https://www.youtube.com/shorts/${YOUTUBE_ID}`),
    );
    expect(shorts.kind).toBe("short");
    expect(shorts.canonicalUrl).toBe(
      `https://www.youtube.com/watch?v=${YOUTUBE_ID}`,
    );

    const live = expectSuccess(
      buildEmbed(`https://www.youtube.com/live/${YOUTUBE_ID}?feature=share`),
    );
    expect(live.kind).toBe("live");
    expect(live.canonicalUrl).toBe(
      `https://www.youtube.com/watch?v=${YOUTUBE_ID}`,
    );

    const embed = expectSuccess(
      buildEmbed(`https://www.youtube.com/embed/${YOUTUBE_ID}`),
    );
    expect(embed.kind).toBe("video");
    expect(embed.canonicalUrl).toBe(
      `https://www.youtube.com/watch?v=${YOUTUBE_ID}`,
    );

    const short = expectSuccess(
      buildEmbed(`https://youtu.be/${YOUTUBE_ID}?si=abc123`),
    );
    expect(short.kind).toBe("video");
    expect(short.canonicalUrl).toBe(
      `https://www.youtube.com/watch?v=${YOUTUBE_ID}`,
    );
    expect(short.code).toContain(`/embed/${YOUTUBE_ID}"`);
  });

  it("clamps width and height to supported ranges", () => {
    const small = expectSuccess(
      buildEmbed(`https://youtu.be/${YOUTUBE_ID}`, { width: 50, height: 10 }),
    );
    expect(small.code).toContain('width="200"');
    expect(small.code).toContain('height="100"');

    const large = expectSuccess(
      buildEmbed(`https://youtu.be/${YOUTUBE_ID}`, {
        width: 9000,
        height: 9000,
      }),
    );
    expect(large.code).toContain('width="1200"');
    expect(large.code).toContain('height="800"');

    const rounded = expectSuccess(
      buildEmbed(`https://youtu.be/${YOUTUBE_ID}`, { width: 640.6 }),
    );
    expect(rounded.code).toContain('width="641"');
    expect(rounded.code).toContain('height="315"');
  });

  it("includes platform notes about third-party loading and ToolHub behavior", () => {
    const result = expectSuccess(buildEmbed(`https://youtu.be/${YOUTUBE_ID}`));
    expect(result.notes.length).toBeGreaterThanOrEqual(3);
    const joined = result.notes.join(" ");
    expect(joined).toContain("youtube-nocookie.com");
    expect(joined).toContain("third-party request");
    expect(joined).toContain("ToolHub itself does not fetch");
    expect(joined).toContain("suggestions");
  });
});

describe("X snippets", () => {
  it("builds the exact default snippet and canonicalizes twitter.com to x.com", () => {
    const result = expectSuccess(
      buildEmbed(
        "https://twitter.com/OpenAI/status/1234567890?s=20&t=abc#frag",
      ),
    );
    expect(result.platform).toBe("x");
    expect(result.platformLabel).toBe("X (Twitter)");
    expect(result.kind).toBe("post");
    expect(result.id).toBe("1234567890");
    expect(result.handle).toBe("OpenAI");
    expect(result.canonicalUrl).toBe(
      "https://x.com/OpenAI/status/1234567890",
    );
    expect(result.code).toBe(
      `<blockquote class="twitter-tweet"><a href="https://x.com/OpenAI/status/1234567890">"View post"</a></blockquote>\n<script async src="https://platform.twitter.com/widgets.js" charset="utf-8"></script>`,
    );
  });

  it("supports /i/status and optional /video/1 paths", () => {
    const iStatus = expectSuccess(
      buildEmbed("https://x.com/i/status/9876543210/video/1"),
    );
    expect(iStatus.handle).toBeNull();
    expect(iStatus.canonicalUrl).toBe("https://x.com/i/status/9876543210");

    const video = expectSuccess(
      buildEmbed("https://x.com/some_user/status/222/video/1"),
    );
    expect(video.handle).toBe("some_user");
    expect(video.canonicalUrl).toBe(
      "https://x.com/some_user/status/222",
    );
  });

  it("escapes captions and never lets caption markup through", () => {
    const caption = `He said "hi" & <script>alert('x')</script>`;
    const result = expectSuccess(
      buildEmbed("https://x.com/OpenAI/status/123", { caption }),
    );
    expect(result.code).not.toContain("<script>alert");
    expect(result.code).not.toContain(`"hi"`);
    expect(result.code).toContain(
      `"He said &quot;hi&quot; &amp; &lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;"`,
    );
  });
});

describe("Instagram snippets", () => {
  it("builds the exact snippet for a reel and normalizes reels links", () => {
    const result = expectSuccess(
      buildEmbed(
        "https://www.instagram.com/reels/CxYz123_-/?utm_source=ig_web",
      ),
    );
    expect(result.platform).toBe("instagram");
    expect(result.kind).toBe("video");
    expect(result.id).toBe("CxYz123_-");
    expect(result.canonicalUrl).toBe(
      "https://www.instagram.com/reel/CxYz123_-/",
    );
    expect(result.code).toBe(
      `<blockquote class="instagram-media" data-instgrm-permalink="https://www.instagram.com/reel/CxYz123_-/" data-instgrm-version="14" style="max-width:540px;margin:0 auto;"><a href="https://www.instagram.com/reel/CxYz123_-/">View post</a></blockquote>\n<script async src="https://www.instagram.com/embed.js"></script>`,
    );
  });

  it("supports post and tv links and escapes captions", () => {
    const post = expectSuccess(
      buildEmbed("https://instagram.com/p/AbC_123/", {
        caption: `A & B "quoted" <b>bold</b>`,
      }),
    );
    expect(post.kind).toBe("post");
    expect(post.canonicalUrl).toBe(
      "https://www.instagram.com/p/AbC_123/",
    );
    expect(post.code).toContain(
      `<a href="https://www.instagram.com/p/AbC_123/">A &amp; B &quot;quoted&quot; &lt;b&gt;bold&lt;/b&gt;</a>`,
    );
    expect(post.code).not.toContain("<b>bold</b>");

    const tv = expectSuccess(
      buildEmbed("https://www.instagram.com/tv/TvCode99"),
    );
    expect(tv.canonicalUrl).toBe("https://www.instagram.com/tv/TvCode99/");
  });
});

describe("Facebook snippets", () => {
  it("builds the exact video iframe with encodeURIComponent href and defaults", () => {
    const result = expectSuccess(
      buildEmbed("https://www.facebook.com/watch/?v=1234567890&ref=share"),
    );
    expect(result.platform).toBe("facebook");
    expect(result.kind).toBe("video");
    expect(result.id).toBe("1234567890");
    expect(result.canonicalUrl).toBe(
      "https://www.facebook.com/watch/?v=1234567890",
    );
    const encoded = encodeURIComponent(
      "https://www.facebook.com/watch/?v=1234567890",
    );
    expect(encoded).toBe(
      "https%3A%2F%2Fwww.facebook.com%2Fwatch%2F%3Fv%3D1234567890",
    );
    expect(result.code).toBe(
      `<iframe src="https://www.facebook.com/plugins/video.php?href=${encoded}&show_text=false&width=500" width="500" height="280" style="border:none;overflow:hidden" scrolling="no" frameborder="0" allowfullscreen="true" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"></iframe>`,
    );
  });

  it("supports watch/ID, videos, page videos, video.php, and reel shapes", () => {
    const watch = expectSuccess(
      buildEmbed("https://m.facebook.com/watch/555123"),
    );
    expect(watch.canonicalUrl).toBe(
      "https://www.facebook.com/watch/?v=555123",
    );

    const videos = expectSuccess(
      buildEmbed("https://www.facebook.com/videos/555124/"),
    );
    expect(videos.canonicalUrl).toBe(
      "https://www.facebook.com/videos/555124/",
    );

    const pageVideos = expectSuccess(
      buildEmbed("https://www.facebook.com/somepage/videos/555125/"),
    );
    expect(pageVideos.handle).toBe("somepage");
    expect(pageVideos.canonicalUrl).toBe(
      "https://www.facebook.com/somepage/videos/555125/",
    );

    const videoPhp = expectSuccess(
      buildEmbed("https://www.facebook.com/video.php?v=555126"),
    );
    expect(videoPhp.canonicalUrl).toBe(
      "https://www.facebook.com/watch/?v=555126",
    );

    const reel = expectSuccess(
      buildEmbed("https://www.facebook.com/reel/555127/?s=1"),
    );
    expect(reel.canonicalUrl).toBe(
      "https://www.facebook.com/reel/555127/",
    );
  });

  it("clamps Facebook width to the shared 200..1200 range", () => {
    const result = expectSuccess(
      buildEmbed("https://www.facebook.com/reel/555127", {
        width: 10,
        height: 9999,
      }),
    );
    expect(result.code).toContain("&width=200\"");
    expect(result.code).toContain('width="200"');
    expect(result.code).toContain('height="800"');
  });

  it("rejects non-video Facebook paths as not-a-post-url", () => {
    expectError(
      "https://www.facebook.com/somepage/posts/123456",
      "not-a-post-url",
    );
    expectError("https://www.facebook.com/groups/123456", "not-a-post-url");
    expectError("https://www.facebook.com/watch/?v=abc", "not-a-post-url");
  });
});

describe("TikTok snippets", () => {
  it("builds the exact snippet for a handle and video ID", () => {
    const result = expectSuccess(
      buildEmbed(
        "https://www.tiktok.com/@charlidance/video/7234567890123456789?is_from_webapp=1",
      ),
    );
    expect(result.platform).toBe("tiktok");
    expect(result.kind).toBe("video");
    expect(result.handle).toBe("charlidance");
    expect(result.id).toBe("7234567890123456789");
    expect(result.canonicalUrl).toBe(
      "https://www.tiktok.com/@charlidance/video/7234567890123456789",
    );
    expect(result.code).toBe(
      `<blockquote class="tiktok-embed" cite="https://www.tiktok.com/@charlidance/video/7234567890123456789" data-video-id="7234567890123456789" style="max-width:605px;min-width:325px;"><section><a target="_blank" title="View post" href="https://www.tiktok.com/@charlidance/video/7234567890123456789">View post</a></section></blockquote>\n<script async src="https://www.tiktok.com/embed.js"></script>`,
    );
  });

  it("escapes captions in both the title attribute and link text", () => {
    const caption = `Tom & "Jerry" <script>x</script>`;
    const result = expectSuccess(
      buildEmbed("https://www.tiktok.com/@user/video/123", { caption }),
    );
    const escaped =
      "Tom &amp; &quot;Jerry&quot; &lt;script&gt;x&lt;/script&gt;";
    expect(result.code).toContain(`title="${escaped}"`);
    expect(result.code).toContain(`>${escaped}</a>`);
    expect(result.code).not.toContain("<script>x</script>");
    expect(result.code).not.toContain(`"Jerry"`);
  });
});

describe("caption handling", () => {
  it("falls back to the default caption for undefined or blank values", () => {
    const undef = expectSuccess(
      buildEmbed("https://x.com/OpenAI/status/123"),
    );
    expect(undef.code).toContain(`>"View post"</a>`);

    const blank = expectSuccess(
      buildEmbed("https://x.com/OpenAI/status/123", { caption: "   " }),
    );
    expect(blank.code).toContain(`>"View post"</a>`);
  });

  it("caps captions at 200 characters", () => {
    const result = expectSuccess(
      buildEmbed("https://x.com/OpenAI/status/123", {
        caption: "a".repeat(250),
      }),
    );
    expect(MAX_CAPTION_LENGTH).toBe(200);
    expect(result.code).toContain("a".repeat(200));
    expect(result.code).not.toContain("a".repeat(201));
  });
});

describe("errors", () => {
  it("reports empty input", () => {
    expectError("", "empty-input");
    expectError("   ", "empty-input");
  });

  it("enforces the 2048-character URL cap", () => {
    expect(MAX_URL_LENGTH).toBe(2048);
    const base = "https://youtu.be/dQw4w9WgXcQ?x=";
    const exact = base + "a".repeat(MAX_URL_LENGTH - base.length);
    expect(exact.length).toBe(MAX_URL_LENGTH);
    expectSuccess(buildEmbed(exact));

    const tooLong = exact + "a";
    expect(tooLong.length).toBe(MAX_URL_LENGTH + 1);
    expectError(tooLong, "too-long");
  });

  it("rejects malformed URLs and non-http(s) schemes", () => {
    expectError("not a URL", "invalid-url");
    expectError("youtube.com/watch?v=dQw4w9WgXcQ", "invalid-url");
    expectError("javascript:alert(1)", "invalid-url");
    expectError("ftp://www.youtube.com/watch?v=dQw4w9WgXcQ", "invalid-url");
    expectError("data:text/html,<script>alert(1)</script>", "invalid-url");
  });

  it("rejects unsupported hosts", () => {
    expectError("https://example.com/watch?v=dQw4w9WgXcQ", "unsupported-host");
    expectError("https://vimeo.com/123456", "unsupported-host");
    expectError("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", "unsupported-host");
  });

  it("rejects supported hosts with unrecognized paths or IDs", () => {
    expectError("https://www.youtube.com/channel/UC123", "not-a-post-url");
    expectError("https://www.youtube.com/watch?v=short", "not-a-post-url");
    expectError("https://youtu.be/too-short", "not-a-post-url");
    expectError("https://x.com/home", "not-a-post-url");
    expectError("https://x.com/OpenAI", "not-a-post-url");
    expectError("https://x.com/OpenAI/status/notanid", "not-a-post-url");
    expectError("https://www.instagram.com/explore/", "not-a-post-url");
    expectError("https://www.tiktok.com/@user", "not-a-post-url");
  });

  it("reports unresolved short links", () => {
    expectError("https://fb.watch/abc123/", "unresolved-short-link");
    expectError("https://www.facebook.com/share/v/abc123/", "unresolved-short-link");
    expectError("https://vm.tiktok.com/ZM123abc/", "unresolved-short-link");
    expectError("https://vt.tiktok.com/ZS123abc/", "unresolved-short-link");
    expectError("https://www.tiktok.com/t/ZT123abc/", "unresolved-short-link");
  });
});

describe("safety and notes", () => {
  it("never emits raw pasted URL query text or caption markup", () => {
    const x = expectSuccess(
      buildEmbed(
        `https://twitter.com/OpenAI/status/123?ref="><script>alert(1)</script>&x=&y=<img src=x>`,
      ),
    );
    expect(x.code).not.toContain("<script>alert(1)</script>");
    expect(x.code).not.toContain("<img src=x>");
    expect(x.code).not.toContain("?ref=");
    expect(x.canonicalUrl).toBe("https://x.com/OpenAI/status/123");

    const fb = expectSuccess(
      buildEmbed("https://www.facebook.com/watch/?v=1234567890&evil=<script>"),
    );
    expect(fb.code).not.toContain("<script>");
    expect(fb.code).not.toContain("facebook.com/watch/?v=1234567890&evil");
    expect(fb.code).toContain(encodeURIComponent(fb.canonicalUrl));
  });

  it("includes platform-specific notes and script requirements", () => {
    const x = expectSuccess(buildEmbed("https://x.com/OpenAI/status/123"));
    expect(x.notes.join(" ")).toContain("widgets.js");

    const instagram = expectSuccess(
      buildEmbed("https://www.instagram.com/p/AbC_123/"),
    );
    expect(instagram.notes.join(" ")).toContain("embed.js");

    const facebook = expectSuccess(
      buildEmbed("https://www.facebook.com/reel/555127"),
    );
    expect(facebook.notes.join(" ")).toContain("plugins/video.php");

    const tiktok = expectSuccess(
      buildEmbed("https://www.tiktok.com/@user/video/123"),
    );
    expect(tiktok.notes.join(" ")).toContain("embed.js");

    for (const result of [x, instagram, facebook, tiktok]) {
      const joined = result.notes.join(" ");
      expect(joined).toContain("third-party request");
      expect(joined).toContain("ToolHub itself does not fetch");
      expect(joined).toContain("Short links");
    }
  });
});