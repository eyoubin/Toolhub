import type { LinkPlatform } from "./types";

export interface ClassifiedLink {
  platform: LinkPlatform;
  platformLabel: string;
  kind: string;
  id: string | null;
  handle: string | null;
  canonicalUrl: string;
  originalUrl: string;
  resolved: boolean;
}

export function trimTrailingPunctuation(url: string): string {
  let out = url.trim();
  while (out.length > 0) {
    const last = out[out.length - 1];
    if (last !== undefined && ".,;:!?".includes(last)) { out = out.slice(0, -1); continue; }
    if (last === ")" || last === "]" || last === "}") {
      const open = last === ")" ? "(" : last === "]" ? "[" : "{";
      let opens = 0;
      let closes = 0;
      for (const ch of out) {
        if (ch === open) opens += 1;
        else if (ch === last) closes += 1;
      }
      if (closes > opens) { out = out.slice(0, -1); continue; }
    }
    break;
  }
  return out;
}

const X_HOSTS = new Set(["x.com", "www.x.com", "mobile.x.com", "m.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com", "m.twitter.com"]);
const YT_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "www.youtu.be"]);
const IG_HOSTS = new Set(["instagram.com", "www.instagram.com", "m.instagram.com"]);
const FB_HOSTS = new Set(["facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com"]);
const FB_SHORT_HOSTS = new Set(["fb.watch", "www.fb.watch"]);
const TT_HOSTS = new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com"]);
const TT_SHORT_HOSTS = new Set(["vm.tiktok.com", "vt.tiktok.com"]);

function make(platform: LinkPlatform, platformLabel: string, kind: string, id: string | null, handle: string | null, canonicalUrl: string, originalUrl: string, resolved: boolean): ClassifiedLink {
  return { platform, platformLabel, kind, id, handle, canonicalUrl, originalUrl, resolved };
}

function normalizedOriginal(u: URL): string {
  return `${u.origin}${u.pathname}${u.search}`;
}

export function classifyUrl(input: string): ClassifiedLink | null {
  const trimmed = input.trim();
  if (!trimmed || /^(?:mailto|tel|javascript|data):/i.test(trimmed)) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let u: URL;
  try { u = new URL(candidate); } catch { return null; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const host = u.hostname.toLowerCase();
  const path = u.pathname;
  const originalUrl = trimmed;

  if (X_HOSTS.has(host)) {
    const user = path.match(/^\/([A-Za-z0-9_]{1,15})\/status\/(\d{1,20})(?:\/(?:video|photo)\/1)?\/?$/);
    const id = path.match(/^\/i\/(?:web\/)?status\/(\d{1,20})\/?$/)?.[1] ?? user?.[2];
    if (id) {
      const handle = user?.[1] && user[1].toLowerCase() !== "i" ? user[1] : null;
      const canonicalUrl = handle ? `https://x.com/${handle}/status/${id}` : `https://x.com/i/status/${id}`;
      return make("x", "X", "post", id, handle, canonicalUrl, originalUrl, true);
    }
  }

  if (YT_HOSTS.has(host)) {
    let id: string | undefined;
    let kind = "video";
    if (host === "youtu.be" || host === "www.youtu.be") {
      id = path.match(/^\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
    } else if (path === "/watch" || path === "/watch/") {
      const v = u.searchParams.get("v") ?? "";
      id = /^[A-Za-z0-9_-]{11}$/.test(v) ? v : undefined;
    } else {
      const m = path.match(/^\/(shorts|live|embed|v)\/([A-Za-z0-9_-]{11})\/?$/);
      id = m?.[2];
      if (m?.[1] === "shorts") kind = "short";
      else if (m?.[1] === "live") kind = "live";
      else if (m?.[1] === "embed") kind = "embed";
    }
    if (id) return make("youtube", "YouTube", kind, id, null, `https://www.youtube.com/watch?v=${id}`, originalUrl, true);
  }

  if (IG_HOSTS.has(host)) {
    const m = path.match(/^\/(p|reels|reel|tv)\/([A-Za-z0-9_-]{5,20})\/?$/);
    const seg = m?.[1];
    const code = m?.[2];
    if (seg && code) {
      const norm = seg === "reels" ? "reel" : seg;
      const kind = norm === "p" ? "post" : norm;
      return make("instagram", "Instagram", kind, code, null, `https://www.instagram.com/${norm}/${code}/`, originalUrl, true);
    }
  }

  if (FB_SHORT_HOSTS.has(host)) {
    const code = path.match(/^\/([A-Za-z0-9_-]+)\/?$/)?.[1];
    if (code) return make("facebook", "Facebook", "short-link", code, null, normalizedOriginal(u), originalUrl, false);
  }

  if (FB_HOSTS.has(host)) {
    if (/^\/share(?:\/|$)/.test(path)) {
      return make("facebook", "Facebook", "short-link", null, null, normalizedOriginal(u), originalUrl, false);
    }
    const qv = u.searchParams.get("v") ?? "";
    let id: string | undefined;
    let reel = false;
    if ((path === "/watch" || path === "/watch/") && /^\d+$/.test(qv)) id = qv;
    else if (path === "/video.php" && /^\d+$/.test(qv)) id = qv;
    else {
      id = path.match(/^\/(?:watch|videos|reel)\/(\d+)\/?$/)?.[1] ?? path.match(/^\/[^/]+\/videos\/(\d+)\/?$/)?.[1];
      reel = /^\/reel\//.test(path);
    }
    if (id) {
      const canonicalUrl = reel ? `https://www.facebook.com/reel/${id}/` : `https://www.facebook.com/watch/?v=${id}`;
      return make("facebook", "Facebook", "video", id, null, canonicalUrl, originalUrl, true);
    }
  }

  if (TT_HOSTS.has(host) || TT_SHORT_HOSTS.has(host)) {
    if (TT_SHORT_HOSTS.has(host) && path !== "/" && path !== "") {
      return make("tiktok", "TikTok", "short-link", null, null, normalizedOriginal(u), originalUrl, false);
    }
    const shortCode = path.match(/^\/t\/([A-Za-z0-9_-]+)\/?$/)?.[1];
    if (shortCode) return make("tiktok", "TikTok", "short-link", shortCode, null, normalizedOriginal(u), originalUrl, false);
    const m = path.match(/^\/@([A-Za-z0-9_.]+)\/video\/(\d+)\/?$/);
    const handle = m?.[1];
    const vid = m?.[2];
    if (handle && vid) {
      return make("tiktok", "TikTok", "video", vid, handle, `https://www.tiktok.com/@${handle}/video/${vid}`, originalUrl, true);
    }
  }

  return make("other", "Other link", "link", null, null, normalizedOriginal(u), originalUrl, true);
}