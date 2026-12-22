import {
  MAX_URL_LENGTH,
  type SocialPlatform,
  type SocialUrlErrorKind,
  type SocialUrlInspection,
} from "./types";

const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  x: "X (Twitter)",
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
};

const HOST_PLATFORM: Record<string, SocialPlatform> = {
  "x.com": "x",
  "www.x.com": "x",
  "mobile.x.com": "x",
  "twitter.com": "x",
  "www.twitter.com": "x",
  "mobile.twitter.com": "x",
  "m.twitter.com": "x",
  "youtube.com": "youtube",
  "www.youtube.com": "youtube",
  "m.youtube.com": "youtube",
  "music.youtube.com": "youtube",
  "youtu.be": "youtube",
  "www.youtu.be": "youtube",
  "instagram.com": "instagram",
  "www.instagram.com": "instagram",
  "m.instagram.com": "instagram",
  "facebook.com": "facebook",
  "www.facebook.com": "facebook",
  "m.facebook.com": "facebook",
  "web.facebook.com": "facebook",
  "fb.watch": "facebook",
  "tiktok.com": "tiktok",
  "www.tiktok.com": "tiktok",
  "m.tiktok.com": "tiktok",
  "vm.tiktok.com": "tiktok",
  "vt.tiktok.com": "tiktok",
};

export const SHORT_LINK_WARNING =
  "Short links redirect on the platform and cannot be expanded offline without opening the link.";

const X_HANDLE_RE = /^[A-Za-z0-9_]{1,15}$/;
const X_ID_RE = /^\d{1,20}$/;
const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const IG_CODE_RE = /^[A-Za-z0-9_-]{5,20}$/;
const FB_ID_RE = /^\d+$/;
const FB_CODE_RE = /^[A-Za-z0-9_-]+$/;
const TT_HANDLE_RE = /^[A-Za-z0-9_.]{1,24}$/;
const TT_ID_RE = /^\d+$/;
const TT_CODE_RE = /^[A-Za-z0-9_-]+$/;

function fail(kind: SocialUrlErrorKind, message: string): SocialUrlInspection {
  return { ok: false, kind, message };
}

function notPost(platform: SocialPlatform): SocialUrlInspection {
  const messages: Record<SocialPlatform, string> = {
    x: "That X/Twitter link is not a recognized post URL. Expected /<handle>/status/<id> or /i/status/<id>.",
    youtube:
      "That YouTube link is not a recognized video URL. Expected youtu.be/<id>, /watch?v=<id>, /shorts/<id>, /live/<id>, /embed/<id>, or /v/<id>.",
    instagram:
      "That Instagram link is not a recognized post URL. Expected /p/<code>, /reel/<code>, /reels/<code>, or /tv/<code>.",
    facebook:
      "That Facebook link is not a recognized post or video URL. Expected /watch, /reel, /videos, /video.php, /share, or fb.watch links.",
    tiktok:
      "That TikTok link is not a recognized video URL. Expected /@<handle>/video/<id>, /t/<code>, or vm./vt. short links.",
  };
  return fail("not-a-post-url", messages[platform]);
}

function report(
  platform: SocialPlatform,
  kind: string,
  id: string,
  handle: string | null,
  canonicalUrl: string,
  originalUrl: string,
  resolved: boolean,
  warnings: string[],
): SocialUrlInspection {
  return {
    ok: true,
    platform,
    platformLabel: PLATFORM_LABELS[platform],
    kind,
    id,
    handle,
    canonicalUrl,
    originalUrl,
    resolved,
    warnings,
  };
}

function pathSegments(url: URL): string[] {
  return url.pathname.split("/").filter((part) => part.length > 0);
}

function queryWarnings(url: URL, usedKeys: readonly string[] = []): string[] {
  const warnings: string[] = [];
  const used = new Set(usedKeys.map((key) => key.toLowerCase()));
  const removedKeys: string[] = [];

  url.searchParams.forEach((_value, key) => {
    if (!used.has(key.toLowerCase()) && !removedKeys.includes(key)) {
      removedKeys.push(key);
    }
  });

  if (removedKeys.length > 0) {
    warnings.push(`Removed query parameters: ${removedKeys.join(", ")}.`);
  }

  if (url.hash.length > 1) {
    warnings.push("Removed the URL hash from the canonical URL.");
  }

  return warnings;
}

function parseX(url: URL, originalUrl: string): SocialUrlInspection {
  const segments = pathSegments(url);
  let handle: string | null = null;
  let id: string | null = null;
  let rest: string[] = [];

  if (
    segments.length >= 3 &&
    segments[0].toLowerCase() === "i" &&
    segments[1] === "status"
  ) {
    id = segments[2];
    rest = segments.slice(3);
  } else if (
    segments.length >= 4 &&
    segments[0].toLowerCase() === "i" &&
    segments[1] === "web" &&
    segments[2] === "status"
  ) {
    id = segments[3];
    rest = segments.slice(4);
  } else if (
    segments.length >= 3 &&
    segments[1] === "status" &&
    X_HANDLE_RE.test(segments[0]) &&
    segments[0].toLowerCase() !== "i"
  ) {
    handle = segments[0];
    id = segments[2];
    rest = segments.slice(3);
  }

  if (id === null || !X_ID_RE.test(id)) {
    return notPost("x");
  }

  const trailingOk =
    rest.length === 0 ||
    (rest.length === 2 &&
      (rest[0] === "video" || rest[0] === "photo") &&
      rest[1] === "1");

  if (!trailingOk) {
    return notPost("x");
  }

  const canonicalUrl = handle
    ? `https://x.com/${handle}/status/${id}`
    : `https://x.com/i/status/${id}`;

  return report(
    "x",
    "post",
    id,
    handle,
    canonicalUrl,
    originalUrl,
    true,
    queryWarnings(url),
  );
}

function parseYouTube(url: URL, originalUrl: string): SocialUrlInspection {
  const host = url.hostname.toLowerCase();
  const segments = pathSegments(url);
  let id: string | null = null;
  let kind: string | null = null;
  const usedQueryKeys: string[] = [];

  if (host === "youtu.be" || host === "www.youtu.be") {
    if (segments.length === 1 && YT_ID_RE.test(segments[0])) {
      id = segments[0];
      kind = "video";
    }
  } else if (segments.length === 1 && segments[0] === "watch") {
    const v = url.searchParams.get("v");
    if (v && YT_ID_RE.test(v)) {
      id = v;
      kind = "video";
      usedQueryKeys.push("v");
    }
  } else if (segments.length === 2 && YT_ID_RE.test(segments[1])) {
    if (segments[0] === "shorts") {
      id = segments[1];
      kind = "short";
    } else if (segments[0] === "live") {
      id = segments[1];
      kind = "live";
    } else if (segments[0] === "embed" || segments[0] === "v") {
      id = segments[1];
      kind = "embed";
    }
  }

  if (id === null || kind === null) {
    return notPost("youtube");
  }

  return report(
    "youtube",
    kind,
    id,
    null,
    `https://www.youtube.com/watch?v=${id}`,
    originalUrl,
    true,
    queryWarnings(url, usedQueryKeys),
  );
}

function parseInstagram(url: URL, originalUrl: string): SocialUrlInspection {
  const segments = pathSegments(url);
  let route: "p" | "reel" | "tv" | null = null;
  let code: string | null = null;

  if (segments.length === 2 && IG_CODE_RE.test(segments[1])) {
    const head = segments[0].toLowerCase();
    if (head === "p") {
      route = "p";
      code = segments[1];
    } else if (head === "reel" || head === "reels") {
      route = "reel";
      code = segments[1];
    } else if (head === "tv") {
      route = "tv";
      code = segments[1];
    }
  }

  if (route === null || code === null) {
    return notPost("instagram");
  }

  const kind = route === "p" ? "post" : route === "reel" ? "reel" : "tv";

  return report(
    "instagram",
    kind,
    code,
    null,
    `https://www.instagram.com/${route}/${code}/`,
    originalUrl,
    true,
    queryWarnings(url),
  );
}

function parseFacebook(url: URL, originalUrl: string): SocialUrlInspection {
  const host = url.hostname.toLowerCase();
  const segments = pathSegments(url);

  if (host === "fb.watch") {
    if (segments.length === 1 && FB_CODE_RE.test(segments[0])) {
      const code = segments[0];
      return report(
        "facebook",
        "short-link",
        code,
        null,
        `https://fb.watch/${code}`,
        originalUrl,
        false,
        [SHORT_LINK_WARNING, ...queryWarnings(url)],
      );
    }
    return notPost("facebook");
  }

  if (
    segments[0] === "share" &&
    (segments.length === 2 || segments.length === 3) &&
    segments.slice(1).every((part) => FB_CODE_RE.test(part))
  ) {
    const code = segments[segments.length - 1];
    return report(
      "facebook",
      "short-link",
      code,
      null,
      `https://${host}/${segments.join("/")}`,
      originalUrl,
      false,
      [SHORT_LINK_WARNING, ...queryWarnings(url)],
    );
  }

  if (segments.length === 1 && segments[0] === "video.php") {
    const v = url.searchParams.get("v");
    if (v && FB_ID_RE.test(v)) {
      return report(
        "facebook",
        "video",
        v,
        null,
        `https://www.facebook.com/watch/?v=${v}`,
        originalUrl,
        true,
        queryWarnings(url, ["v"]),
      );
    }
    return notPost("facebook");
  }

  if (segments.length === 1 && segments[0] === "watch") {
    const v = url.searchParams.get("v");
    if (v && FB_ID_RE.test(v)) {
      return report(
        "facebook",
        "watch",
        v,
        null,
        `https://www.facebook.com/watch/?v=${v}`,
        originalUrl,
        true,
        queryWarnings(url, ["v"]),
      );
    }
    return notPost("facebook");
  }

  if (
    segments.length === 2 &&
    segments[0] === "watch" &&
    FB_ID_RE.test(segments[1])
  ) {
    const id = segments[1];
    return report(
      "facebook",
      "watch",
      id,
      null,
      `https://www.facebook.com/watch/?v=${id}`,
      originalUrl,
      true,
      queryWarnings(url),
    );
  }

  if (
    segments.length === 2 &&
    segments[0] === "reel" &&
    FB_ID_RE.test(segments[1])
  ) {
    const id = segments[1];
    return report(
      "facebook",
      "reel",
      id,
      null,
      `https://www.facebook.com/reel/${id}/`,
      originalUrl,
      true,
      queryWarnings(url),
    );
  }

  const videosIndex = segments.indexOf("videos");
  if (
    videosIndex !== -1 &&
    videosIndex === segments.length - 2 &&
    FB_ID_RE.test(segments[segments.length - 1])
  ) {
    const id = segments[segments.length - 1];
    return report(
      "facebook",
      "video",
      id,
      null,
      `https://www.facebook.com/watch/?v=${id}`,
      originalUrl,
      true,
      queryWarnings(url),
    );
  }

  return notPost("facebook");
}

function parseTikTok(url: URL, originalUrl: string): SocialUrlInspection {
  const host = url.hostname.toLowerCase();
  const segments = pathSegments(url);

  if (host === "vm.tiktok.com" || host === "vt.tiktok.com") {
    const last = segments[segments.length - 1];
    if (last && TT_CODE_RE.test(last)) {
      return report(
        "tiktok",
        "short-link",
        last,
        null,
        `https://${host}/${segments.join("/")}`,
        originalUrl,
        false,
        [SHORT_LINK_WARNING, ...queryWarnings(url)],
      );
    }
    return notPost("tiktok");
  }

  if (
    segments.length === 2 &&
    segments[0] === "t" &&
    TT_CODE_RE.test(segments[1])
  ) {
    const code = segments[1];
    return report(
      "tiktok",
      "short-link",
      code,
      null,
      `https://${host}/t/${code}`,
      originalUrl,
      false,
      [SHORT_LINK_WARNING, ...queryWarnings(url)],
    );
  }

  if (
    segments.length === 3 &&
    segments[0].startsWith("@") &&
    segments[1] === "video" &&
    TT_ID_RE.test(segments[2])
  ) {
    const handle = segments[0].slice(1);
    if (TT_HANDLE_RE.test(handle)) {
      const id = segments[2];
      return report(
        "tiktok",
        "video",
        id,
        handle,
        `https://www.tiktok.com/@${handle}/video/${id}`,
        originalUrl,
        true,
        queryWarnings(url),
      );
    }
  }

  return notPost("tiktok");
}

export function inspectSocialUrl(input: string): SocialUrlInspection {
  const trimmed = input.trim();

  if (trimmed.length === 0) {
    return fail("empty-input", "Paste a social post URL to inspect.");
  }

  if (trimmed.length > MAX_URL_LENGTH) {
    return fail(
      "too-long",
      `URL is too long. The maximum is ${MAX_URL_LENGTH.toLocaleString("en-US")} characters.`,
    );
  }

  let candidate: string;
  const schemeMatch = /^([A-Za-z][A-Za-z0-9+.-]*):/.exec(trimmed);

  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    const rest = trimmed.slice(schemeMatch[0].length);

    if ((scheme === "http" || scheme === "https") && rest.startsWith("//")) {
      candidate = trimmed;
    } else if (/^\d+(?:[/?#]|$)/.test(rest)) {
      candidate = `https://${trimmed}`;
    } else {
      return fail(
        "invalid-url",
        `Unsupported URL scheme "${schemeMatch[1]}". Only http and https links can be inspected.`,
      );
    }
  } else {
    candidate = `https://${trimmed}`;
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return fail(
      "invalid-url",
      "That does not look like a valid URL. Check the link and try again.",
    );
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return fail(
      "invalid-url",
      `Unsupported URL scheme "${url.protocol.replace(/:$/, "")}". Only http and https links can be inspected.`,
    );
  }

  const host = url.hostname.toLowerCase();
  const platform = HOST_PLATFORM[host];

  if (!platform) {
    return fail(
      "unsupported-host",
      `Unsupported host "${host || "unknown"}". Supported platforms: X/Twitter, YouTube, Instagram, Facebook, and TikTok.`,
    );
  }

  switch (platform) {
    case "x":
      return parseX(url, trimmed);
    case "youtube":
      return parseYouTube(url, trimmed);
    case "instagram":
      return parseInstagram(url, trimmed);
    case "facebook":
      return parseFacebook(url, trimmed);
    case "tiktok":
      return parseTikTok(url, trimmed);
  }
}
