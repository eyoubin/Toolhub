import {
  MAX_URL_LENGTH,
  type EmbedError,
  type EmbedErrorKind,
  type EmbedKind,
  type ParseResult,
  type ParsedLink,
  type Platform,
} from "./types";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fail(kind: EmbedErrorKind, message: string): EmbedError {
  return { ok: false, kind, message };
}

function normalizeHost(hostname: string): string {
  let host = hostname.toLowerCase();
  if (host.endsWith(".")) {
    host = host.slice(0, -1);
  }
  if (host.startsWith("www.")) {
    host = host.slice(4);
  }
  return host;
}

function parseYouTube(url: URL, host: string): ParseResult {
  const path = url.pathname;
  const idPattern = /^[A-Za-z0-9_-]{11}$/;
  let id: string | null = null;
  let kind: EmbedKind = "video";

  if (host === "youtu.be") {
    const match = /^\/([A-Za-z0-9_-]{11})\/?$/.exec(path);
    if (match) {
      id = match[1];
    }
  } else if (path === "/watch" || path === "/watch/") {
    const candidate = url.searchParams.get("v");
    if (candidate && idPattern.test(candidate)) {
      id = candidate;
    }
  } else {
    const match = /^\/(shorts|live|embed)\/([A-Za-z0-9_-]{11})\/?$/.exec(path);
    if (match) {
      id = match[2];
      if (match[1] === "shorts") {
        kind = "short";
      } else if (match[1] === "live") {
        kind = "live";
      }
    }
  }

  if (!id) {
    return fail(
      "not-a-post-url",
      "That YouTube link does not contain a recognizable video, Shorts, or live ID.",
    );
  }

  const link: ParsedLink = {
    platform: "youtube",
    platformLabel: "YouTube",
    kind,
    id,
    handle: null,
    canonicalUrl: `https://www.youtube.com/watch?v=${id}`,
  };
  return { ok: true, link };
}

function parseX(url: URL, host: string): ParseResult {
  const path = url.pathname;
  const statusMatch =
    /^\/([A-Za-z0-9_]{1,30})\/status\/([0-9]+)(?:\/video\/[0-9]+)?\/?$/.exec(
      path,
    );

  if (!statusMatch) {
    return fail(
      "not-a-post-url",
      `That ${host} link is not a post or video status URL.`,
    );
  }

  const rawHandle = statusMatch[1];
  const id = statusMatch[2];
  const isI = rawHandle.toLowerCase() === "i";
  const canonicalUrl = isI
    ? `https://x.com/i/status/${id}`
    : `https://x.com/${rawHandle}/status/${id}`;

  const link: ParsedLink = {
    platform: "x",
    platformLabel: "X (Twitter)",
    kind: "post",
    id,
    handle: isI ? null : rawHandle,
    canonicalUrl,
  };
  return { ok: true, link };
}

function parseInstagram(url: URL): ParseResult {
  const path = url.pathname;
  const match = /^\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)\/?$/.exec(path);
  if (!match) {
    return fail(
      "not-a-post-url",
      "That Instagram link is not a post, reel, or TV URL.",
    );
  }

  const rawType = match[1].toLowerCase();
  const code = match[2];
  const canonicalType = rawType === "reels" ? "reel" : rawType;
  const kind: EmbedKind = canonicalType === "reel" ? "video" : "post";

  const link: ParsedLink = {
    platform: "instagram",
    platformLabel: "Instagram",
    kind,
    id: code,
    handle: null,
    canonicalUrl: `https://www.instagram.com/${canonicalType}/${code}/`,
  };
  return { ok: true, link };
}

function parseFacebook(url: URL): ParseResult {
  const path = url.pathname;
  const lowerPath = path.toLowerCase();

  if (lowerPath === "/share" || lowerPath.startsWith("/share/")) {
    return fail(
      "unresolved-short-link",
      "Facebook share links must be opened in a browser to copy the full post or video URL before building an embed.",
    );
  }

  let id: string | null = null;
  let handle: string | null = null;
  let canonicalUrl = "";

  if (lowerPath === "/watch" || lowerPath === "/watch/") {
    const candidate = url.searchParams.get("v");
    if (candidate && /^[0-9]+$/.test(candidate)) {
      id = candidate;
      canonicalUrl = `https://www.facebook.com/watch/?v=${candidate}`;
    }
  } else if (lowerPath === "/video.php") {
    const candidate = url.searchParams.get("v");
    if (candidate && /^[0-9]+$/.test(candidate)) {
      id = candidate;
      canonicalUrl = `https://www.facebook.com/watch/?v=${candidate}`;
    }
  } else {
    const watchPath = /^\/watch\/([0-9]+)\/?$/.exec(path);
    const reelPath = /^\/reel\/([0-9]+)\/?$/.exec(path);
    const videosPath = /^\/videos\/([0-9]+)\/?$/.exec(path);
    const pageVideosPath = /^\/([A-Za-z0-9_.-]+)\/videos\/([0-9]+)\/?$/.exec(
      path,
    );

    if (watchPath) {
      id = watchPath[1];
      canonicalUrl = `https://www.facebook.com/watch/?v=${watchPath[1]}`;
    } else if (reelPath) {
      id = reelPath[1];
      canonicalUrl = `https://www.facebook.com/reel/${reelPath[1]}/`;
    } else if (videosPath) {
      id = videosPath[1];
      canonicalUrl = `https://www.facebook.com/videos/${videosPath[1]}/`;
    } else if (pageVideosPath) {
      handle = pageVideosPath[1];
      id = pageVideosPath[2];
      canonicalUrl = `https://www.facebook.com/${handle}/videos/${id}/`;
    }
  }

  if (!id || !canonicalUrl) {
    return fail(
      "not-a-post-url",
      "That Facebook link is not a supported video, reel, or watch URL. Only Facebook video shapes can be embedded here.",
    );
  }

  const link: ParsedLink = {
    platform: "facebook",
    platformLabel: "Facebook",
    kind: "video",
    id,
    handle,
    canonicalUrl,
  };
  return { ok: true, link };
}

function parseTikTok(url: URL): ParseResult {
  const path = url.pathname;
  const lowerPath = path.toLowerCase();

  if (lowerPath === "/t" || lowerPath.startsWith("/t/")) {
    return fail(
      "unresolved-short-link",
      "TikTok short links must be opened in a browser to copy the full video URL before building an embed.",
    );
  }

  const match = /^\/@([A-Za-z0-9_.-]+)\/video\/([0-9]+)\/?$/.exec(path);
  if (!match) {
    return fail(
      "not-a-post-url",
      "That TikTok link is not a /@user/video/ID URL.",
    );
  }

  const handle = match[1];
  const id = match[2];
  const link: ParsedLink = {
    platform: "tiktok",
    platformLabel: "TikTok",
    kind: "video",
    id,
    handle,
    canonicalUrl: `https://www.tiktok.com/@${handle}/video/${id}`,
  };
  return { ok: true, link };
}

const X_HOSTS = new Set(["x.com", "twitter.com", "mobile.twitter.com"]);
const YOUTUBE_HOSTS = new Set(["youtube.com", "m.youtube.com", "youtu.be"]);
const INSTAGRAM_HOSTS = new Set(["instagram.com", "m.instagram.com"]);
const FACEBOOK_HOSTS = new Set([
  "facebook.com",
  "m.facebook.com",
  "web.facebook.com",
]);
const TIKTOK_HOSTS = new Set(["tiktok.com", "m.tiktok.com"]);
const TIKTOK_SHORT_HOSTS = new Set(["vm.tiktok.com", "vt.tiktok.com"]);

export function parseEmbedLink(input: string): ParseResult {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return fail(
      "empty-input",
      "Paste a YouTube, X, Instagram, Facebook, or TikTok link first.",
    );
  }
  if (trimmed.length > MAX_URL_LENGTH) {
    return fail(
      "too-long",
      `URL input is limited to ${MAX_URL_LENGTH.toLocaleString("en-US")} characters.`,
    );
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return fail(
      "invalid-url",
      "That does not look like a valid absolute URL. Include https:// at the start.",
    );
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return fail(
      "invalid-url",
      "Only http and https URLs are supported. Other schemes are rejected.",
    );
  }

  const host = normalizeHost(url.hostname);

  if (TIKTOK_SHORT_HOSTS.has(host) || host === "fb.watch") {
    return fail(
      "unresolved-short-link",
      "Short links must be opened in a browser to copy the full post or video URL before building an embed.",
    );
  }

  if (YOUTUBE_HOSTS.has(host)) {
    return parseYouTube(url, host);
  }
  if (X_HOSTS.has(host)) {
    return parseX(url, host);
  }
  if (INSTAGRAM_HOSTS.has(host)) {
    return parseInstagram(url);
  }
  if (FACEBOOK_HOSTS.has(host)) {
    return parseFacebook(url);
  }
  if (TIKTOK_HOSTS.has(host)) {
    return parseTikTok(url);
  }

  return fail(
    "unsupported-host",
    "That host is not supported. Paste a post or video link from YouTube, X/Twitter, Instagram, Facebook, or TikTok.",
  );
}

export function platformName(platform: Platform): string {
  switch (platform) {
    case "youtube":
      return "YouTube";
    case "x":
      return "X (Twitter)";
    case "instagram":
      return "Instagram";
    case "facebook":
      return "Facebook";
    case "tiktok":
      return "TikTok";
  }
}