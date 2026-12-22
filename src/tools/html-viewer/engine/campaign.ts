/**
 * Campaign link replacement + open-tracking pixel insertion for email
 * creatives. Pure string transforms — no DOM required.
 */

import {
  UNSUB_LANGUAGES,
  detectUnsubAnchors,
  looksLikeUnsub,
  type UnsubAnchor,
} from "./unsub-dictionary";

export interface CampaignUrls {
  click: string;
  unsub: string;
  trackingImg: string;
}

export const DEFAULT_CAMPAIGN_URLS: CampaignUrls = {
  click: "http://[placeholder1]/[click]",
  unsub: "http://[placeholder1]/[unsb]",
  trackingImg: "http://[placeholder1]/track/[open]",
};

/** Previous default — migrated away from automatically on load. */
const LEGACY_TRACKING_IMG = "http://[domain]/track/[open]";

export function migrateCampaignUrls(urls: CampaignUrls): CampaignUrls {
  if (urls.trackingImg === LEGACY_TRACKING_IMG) {
    return { ...urls, trackingImg: DEFAULT_CAMPAIGN_URLS.trackingImg };
  }
  return urls;
}

export interface CampaignOptions {
  /** Dictionary language — relabels detected unsub links' visible text. */
  unsubLanguage?: string | null;
  /** Which phrase variant to use; defaults to the language's first. */
  unsubPhrase?: string | null;
  /** Insert a compliance footer block when no unsub link exists. */
  insertIfMissing?: boolean;
}

export interface CampaignResult {
  html: string;
  clickCount: number;
  unsubCount: number;
  /** How many unsub links got their text rewritten from the dictionary. */
  relabeledCount: number;
  /** True when a footer unsub block was appended (none existed). */
  insertedBlock: boolean;
  /** The unsub-hinting anchors found in the input, for the UI. */
  foundUnsubs: UnsubAnchor[];
}

function escapeAttr(value: string): string {
  return value.replace(/"/g, "%22");
}

/** Replace every anchor's href with the click or unsub tracking URL. */
export function replaceCampaignLinks(
  html: string,
  urls: CampaignUrls,
  relabelText?: string | null,
): { html: string; clickCount: number; unsubCount: number; relabeledCount: number } {
  let clickCount = 0;
  let unsubCount = 0;
  let relabeledCount = 0;

  const anchorRe = /<a\b[^>]*>[\s\S]*?<\/a\s*>/gi;
  const out = html.replace(anchorRe, (anchor) => {
    const isUnsub = looksLikeUnsub(anchor);
    const url = isUnsub ? urls.unsub : urls.click;
    if (isUnsub) unsubCount += 1;
    else clickCount += 1;
    // Replace (or inject) the href attribute inside the opening tag.
    const openEnd = anchor.indexOf(">");
    let openTag = anchor.slice(0, openEnd);
    let rest = anchor.slice(openEnd);
    openTag = /href\s*=/i.test(openTag)
      ? openTag.replace(
          /href\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i,
          `href="${escapeAttr(url)}"`,
        )
      : openTag.replace(/<a\b/i, `<a href="${escapeAttr(url)}"`);
    if (isUnsub && relabelText) {
      rest = rest.replace(/^>([\s\S]*)(<\/a\s*>)$/i, (_m, _inner, close) => {
        relabeledCount += 1;
        return `>${relabelText}${close}`;
      });
    }
    return openTag + rest;
  });

  return { html: out, clickCount, unsubCount, relabeledCount };
}

/** Compliance footer block — sentence with a linked short phrase. */
export function buildUnsubBlock(urls: CampaignUrls, languageCode: string, phrase?: string | null): string {
  const language =
    UNSUB_LANGUAGES.find((l) => l.code === languageCode) ?? UNSUB_LANGUAGES[0];
  const linkText = phrase || language.linkTexts[0];
  const link = `<a href="${escapeAttr(urls.unsub)}" style="color:#888888;text-decoration:underline;">${linkText}</a>`;
  const sentence = language.sentence.replace("{link}", link);
  return `<p style="font-size:11px;line-height:1.6;color:#888888;margin:12px 0 0 0;padding:0;">${sentence}</p>`;
}

/** Insert the footer unsub block before </body> (or append). */
export function insertUnsubBlock(
  html: string,
  urls: CampaignUrls,
  languageCode: string,
  phrase?: string | null,
): { html: string; inserted: boolean } {
  const block = buildUnsubBlock(urls, languageCode, phrase);
  if (/<\/body\s*>/i.test(html)) {
    return { html: html.replace(/<\/body\s*>/i, `${block}</body>`), inserted: true };
  }
  if (/<\/html\s*>/i.test(html)) {
    return { html: html.replace(/<\/html\s*>/i, `${block}</html>`), inserted: true };
  }
  return { html: html + block, inserted: true };
}

export interface TrackingResult {
  html: string;
  added: boolean;
}

function trackingImgTag(src: string): string {
  return `<img src="${src}" width="1" height="1" border="0" alt="" style="display:none" />`;
}

/** Insert the 1×1 open-tracking pixel before </body> (or append). */
export function addTrackingImage(html: string, src: string): TrackingResult {
  if (!src.trim()) return { html, added: false };
  const tag = trackingImgTag(src.trim());
  // Duplicate guard: same tracking src already present.
  if (html.includes(`src="${src.trim()}"`)) return { html, added: false };

  if (/<\/body\s*>/i.test(html)) {
    return { html: html.replace(/<\/body\s*>/i, `${tag}</body>`), added: true };
  }
  if (/<\/html\s*>/i.test(html)) {
    return { html: html.replace(/<\/html\s*>/i, `${tag}</html>`), added: true };
  }
  return { html: html + tag, added: true };
}

/** Both actions in one pass — links first, then the tracking pixel. */
export function applyCampaign(
  html: string,
  urls: CampaignUrls,
  options?: CampaignOptions,
): CampaignResult & TrackingResult {
  const foundUnsubs = detectUnsubAnchors(html);
  const phrase =
    options?.unsubPhrase ||
    (options?.unsubLanguage
      ? (UNSUB_LANGUAGES.find((l) => l.code === options.unsubLanguage)?.linkTexts[0] ?? null)
      : null);
  const links = replaceCampaignLinks(html, urls, phrase);
  let out = links.html;
  let insertedBlock = false;
  if (options?.insertIfMissing && links.unsubCount === 0 && options.unsubLanguage) {
    const insert = insertUnsubBlock(out, urls, options.unsubLanguage, phrase);
    out = insert.html;
    insertedBlock = insert.inserted;
  }
  const tracking = addTrackingImage(out, urls.trackingImg);
  return {
    html: tracking.html,
    clickCount: links.clickCount,
    unsubCount: links.unsubCount,
    relabeledCount: links.relabeledCount,
    insertedBlock,
    foundUnsubs,
    added: tracking.added,
  };
}
