import { twinOf, type HomoglyphScope } from "./homoglyphs";
import { createRangePredicate, findProtectedRanges } from "@/lib/protected-tokens";

export interface GenerateOptions {
  /** Share of eligible letters to convert, 0..1. */
  ratio: number;
  scope: HomoglyphScope;
}

export interface GenerateResult {
  output: string;
  injected: number;
  eligible: number;
}

export class GeneratorSafetyError extends Error {
  findings: string[];
  constructor(findings: string[]) {
    super(
      "Potential impersonation targets found in the text (URLs, domains or brand names).",
    );
    this.name = "GeneratorSafetyError";
    this.findings = findings;
  }
}

const DOMAIN_RE =
  /(?:https?:\/\/|www\.)\S+|(?:[\w-]+\.)+(?:com|net|org|io|dev|info|edu|gov|ru|ua|bg|rs|mk|by|kz|uz)\b/gi;
const BRAND_RE =
  /\b(?:google|gmail|youtube|facebook|instagram|whatsapp|twitter|amazon|apple|microsoft|paypal|visa|mastercard|sberbank|sber|yandex|vkontakte|vk|telegram|tiktok|linkedin|netflix|openai|chatgpt|aliexpress|booking)\b/gi;

function findSafetyIssues(text: string): string[] {
  const findings: string[] = [];
  const domain = text.match(DOMAIN_RE);
  if (domain) findings.push(...domain.slice(0, 5).map((d) => `domain/URL: ${d}`));
  const brand = text.match(BRAND_RE);
  if (brand) findings.push(...brand.slice(0, 5).map((b) => `brand: ${b}`));
  return findings;
}

/** Dominant script decides which direction the twins are injected. */
function dominantScriptIsCyrillic(text: string): boolean {
  let latin = 0;
  let cyrillic = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x400 && code <= 0x52f) cyrillic += 1;
    else if ((code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a)) {
      latin += 1;
    }
  }
  return cyrillic >= latin;
}

/**
 * Homoglyph Robustness Generator — injects visual twins at the requested
 * ratio for OCR / spam-filter / scanner stress testing. Refuses texts
 * containing URLs, domains or known brand names (anti-impersonation guard).
 */
export function generateTestText(
  text: string,
  options: GenerateOptions,
): GenerateResult {
  const findings = findSafetyIssues(text);
  if (findings.length > 0) throw new GeneratorSafetyError(findings);

  const dominantCyrillic = dominantScriptIsCyrillic(text);
  // Inject twins toward the OPPOSITE script of the dominant one.
  const direction = dominantCyrillic ? "cyrillic-to-latin" : "latin-to-cyrillic";
  // Placeholder tokens like [username] are never touched.
  const isProtected = createRangePredicate(findProtectedRanges(text));

  const eligible: number[] = [];
  let charIndex = 0;
  for (const ch of text) {
    const info = isProtected(charIndex)
      ? null
      : twinOf(ch, options.scope);
    if (info && info.direction === direction) {
      eligible.push(charIndex);
    }
    charIndex += ch.length;
  }

  const targetCount = Math.min(
    eligible.length,
    Math.round(options.ratio * eligible.length),
  );
  // Partial Fisher–Yates: pick targetCount distinct positions.
  for (let i = 0; i < targetCount; i++) {
    const j = i + Math.floor(Math.random() * (eligible.length - i));
    const tmp = eligible[i] as number;
    eligible[i] = eligible[j] as number;
    eligible[j] = tmp;
  }
  const picked = new Set(eligible.slice(0, targetCount));

  let output = "";
  let injected = 0;
  charIndex = 0;
  for (const ch of text) {
    if (picked.has(charIndex)) {
      const info = twinOf(ch, options.scope);
      if (info) {
        output +=
          ch === ch.toUpperCase() ? info.twin.toUpperCase() : info.twin;
        injected += 1;
        charIndex += ch.length;
        continue;
      }
    }
    output += ch;
    charIndex += ch.length;
  }

  return { output, injected, eligible: eligible.length };
}
