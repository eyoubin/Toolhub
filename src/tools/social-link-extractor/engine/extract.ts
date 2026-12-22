import { classifyUrl, trimTrailingPunctuation } from "./links";
import { inputByteLength, MAX_INPUT_BYTES, MAX_LINKS, type ExtractOptions, type ExtractResult, type ExtractedLink } from "./types";

const HTML_HINT = /<(?:a|html|body|!doctype|div|p)\b/i;
const URL_SCAN = /(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;

function scanUrls(text: string): string[] {
  return text.match(URL_SCAN) ?? [];
}

function isSkippable(raw: string): boolean {
  return /^(?:mailto:|tel:|javascript:|data:)/i.test(raw) || raw.startsWith("/") || raw.startsWith("#");
}

function normalizeCandidate(raw: string): string {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
}

export function extractSocialLinks(input: string, options: ExtractOptions = {}): ExtractResult {
  if (!input.trim()) return { state: "empty-input" };
  const maxBytes = options.maxBytes ?? MAX_INPUT_BYTES;
  const byteLength = inputByteLength(input);
  if (byteLength > maxBytes) return { state: "too-large", byteLength, maxBytes };

  const raw: string[] = [];
  if (HTML_HINT.test(input) && typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(input, "text/html");
    doc.querySelectorAll("a[href]").forEach((el) => {
      const href = (el.getAttribute("href") ?? "").trim();
      if (/^(?:https?:\/\/|www\.)/i.test(href)) raw.push(href);
    });
    raw.push(...scanUrls(doc.body?.textContent ?? ""));
  } else {
    raw.push(...scanUrls(input));
  }

  const byCanonical = new Map<string, ExtractedLink>();
  for (const candidate of raw) {
    const cleaned = trimTrailingPunctuation(candidate);
    if (!cleaned || isSkippable(cleaned)) continue;
    const classified = classifyUrl(normalizeCandidate(cleaned));
    if (!classified) continue;
    const existing = byCanonical.get(classified.canonicalUrl);
    if (existing) {
      existing.occurrences += 1;
      continue;
    }
    byCanonical.set(classified.canonicalUrl, { ...classified, occurrences: 1 });
  }

  const all = Array.from(byCanonical.values());
  const supported = all.filter((link) => link.platform !== "other");
  const other = all.filter((link) => link.platform === "other");
  const includeAll = options.includeAll === true;
  const filtered = includeAll ? all : supported;

  if (filtered.length === 0) {
    if (!includeAll && other.length > 0) {
      return {
        state: "no-links",
        message: `No supported social links were found. ${other.length} other link(s) were ignored because only social links are included.`,
      };
    }
    return { state: "no-links", message: "No links were found in the input." };
  }

  const cap = options.maxLinks ?? MAX_LINKS;
  const totalFound = filtered.length;
  const truncated = totalFound > cap;
  const links = truncated ? filtered.slice(0, cap) : filtered;
  const warnings: string[] = [];
  if (truncated) warnings.push(`Showing first ${cap} of ${totalFound} links.`);

  return {
    state: "success",
    links,
    totalFound,
    shown: links.length,
    truncated,
    supportedCount: supported.length,
    otherCount: other.length,
    warnings,
  };
}