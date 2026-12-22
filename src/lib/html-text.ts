/**
 * HTML-aware text extraction and rewriting shared by tools that operate on
 * human-readable copy inside an HTML creative.
 *
 * Unlike DOMParser serialization, rewriting here preserves every byte of the
 * original markup. Only the source ranges between tags are decoded, converted
 * and encoded again; tags, attributes, comments, doctypes, scripts, styles,
 * links and whitespace outside changed text remain untouched.
 */

const SKIP_TAGS = new Set([
  "script",
  "style",
  "textarea",
  "noscript",
  "template",
  "title",
]);

const HIDDEN_TAG_RE = /\b(?:hidden|inert)(?:\s|=|>|\/)/i;
const ARIA_HIDDEN_RE = /\baria-hidden\s*=\s*(?:["']\s*true\s*["']|true\b)/i;
const HIDDEN_STYLE_RE = /\bstyle\s*=\s*(["'])([\s\S]*?)\1/i;

interface TextRange {
  start: number;
  end: number;
  text: string;
}

export function isFullDocument(html: string): boolean {
  return /<!doctype\s+html|<html[\s>]/i.test(html);
}

function decodeEntities(text: string): string {
  if (!text.includes("&")) return text;
  if (typeof document !== "undefined") {
    const textarea = document.createElement("textarea");
    textarea.innerHTML = text;
    return textarea.value;
  }
  return text
    .replace(/&nbsp;/gi, "\u00a0")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, value: string) => String.fromCodePoint(Number(value)))
    .replace(/&#x([\da-f]+);/gi, (_, value: string) =>
      String.fromCodePoint(Number.parseInt(value, 16)),
    );
}

function encodeText(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function tagName(tagSource: string): string | undefined {
  return /^<\/?\s*([a-z][\w:-]*)/i.exec(tagSource)?.[1]?.toLowerCase();
}

function opensHiddenElement(tagSource: string): boolean {
  if (HIDDEN_TAG_RE.test(tagSource) || ARIA_HIDDEN_RE.test(tagSource)) return true;
  const style = HIDDEN_STYLE_RE.exec(tagSource)?.[2] ?? "";
  return (
    /(?:^|;)\s*display\s*:\s*none\b/i.test(style) ||
    /(?:^|;)\s*visibility\s*:\s*hidden\b/i.test(style) ||
    /(?:^|;)\s*font-size\s*:\s*0(?:px)?\b/i.test(style)
  );
}

function isVoidElement(name: string): boolean {
  return new Set([
    "area",
    "base",
    "br",
    "col",
    "embed",
    "hr",
    "img",
    "input",
    "link",
    "meta",
    "param",
    "source",
    "track",
    "wbr",
  ]).has(name);
}

function textRanges(html: string): TextRange[] {
  const ranges: TextRange[] = [];
  const stack: Array<{ name: string; skipped: boolean; hidden: boolean }> = [];
  const tokenRe = /<!--[\s\S]*?-->|<![^>]*>|<\?[\s\S]*?\?>|<[^>]*>|[^<]+/g;

  for (const match of html.matchAll(tokenRe)) {
    const source = match[0];
    const start = match.index ?? 0;
    if (!source.startsWith("<")) {
      if (
        source.trim() &&
        !stack.some((entry) => entry.skipped || entry.hidden)
      ) {
        ranges.push({ start, end: start + source.length, text: decodeEntities(source) });
      }
      continue;
    }

    if (/^<!--|^<!|^<\?/i.test(source)) continue;
    const name = tagName(source);
    if (!name) continue;

    if (/^<\//.test(source)) {
      const index = stack.map((entry) => entry.name).lastIndexOf(name);
      if (index >= 0) stack.splice(index);
      continue;
    }

    if (/\/\s*>$/.test(source) || isVoidElement(name)) continue;
    stack.push({
      name,
      skipped: SKIP_TAGS.has(name),
      hidden: opensHiddenElement(source),
    });
  }

  return ranges;
}

/** Human-readable text node contents in source order. */
export function collectHtmlTextNodes(html: string): string[] {
  return textRanges(html).map((range) => range.text);
}

/**
 * Applies `convert` to human-readable text while preserving source markup.
 * Only changed text ranges are entity-encoded and replaced.
 */
export function applyToHtmlTextNodes(
  html: string,
  convert: (text: string) => string,
): string {
  const ranges = textRanges(html);
  let output = html;
  for (let index = ranges.length - 1; index >= 0; index -= 1) {
    const range = ranges[index] as TextRange;
    const converted = convert(range.text);
    if (converted === range.text) continue;
    output = output.slice(0, range.start) + encodeText(converted) + output.slice(range.end);
  }
  return output;
}

/** Async variant for tools whose per-range transform calls a server. */
export async function mapHtmlTextNodesAsync(
  html: string,
  convert: (text: string) => Promise<string>,
): Promise<string> {
  const ranges = textRanges(html);
  const replacements = await Promise.all(
    ranges.map(async (range) => ({ range, converted: await convert(range.text) })),
  );
  let output = html;
  for (let index = replacements.length - 1; index >= 0; index -= 1) {
    const { range, converted } = replacements[index] as {
      range: TextRange;
      converted: string;
    };
    if (converted === range.text) continue;
    output = output.slice(0, range.start) + encodeText(converted) + output.slice(range.end);
  }
  return output;
}

/** Concatenated human-readable copy for analysis and language detection. */
export function extractHtmlText(html: string): string {
  return collectHtmlTextNodes(html).join(" ");
}
