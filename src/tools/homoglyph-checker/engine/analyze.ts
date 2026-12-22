import {
  MAX_INPUT_BYTES,
  type AnalyzeOptions,
  type AnalyzeResult,
  type AnalyzeSuccess,
  type ConfusableEntry,
  type DomainReport,
  type Finding,
  type RiskLevel,
  type ScriptCount,
  type ScriptName,
} from "./types";
import { confusableFor, scriptOfCodePoint } from "./scripts";
import { decodePunycodeLabel } from "./punycode";

const LETTER_RE = /\p{L}/u;
const WORD_CHAR_RE = /[\p{L}\p{M}\p{N}]/u;
const MIXABLE_SCRIPTS: ReadonlySet<ScriptName> = new Set<ScriptName>([
  "Cyrillic",
  "Greek",
  "Armenian",
]);

const EMAIL_RE = /[\p{L}\p{N}._%+\-]+@[\p{L}\p{N}.\-]+\.[\p{L}]{2,}/gu;
const URL_RE = /https?:\/\/[^\s<>"']+/giu;
const DOMAIN_RE =
  /(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+(?:[\p{L}]{2,}|xn--[a-z0-9-]+)/giu;

const DEFAULT_MAX_FINDINGS = 200;
const CONTEXT_RADIUS = 12;

interface HiddenInfo {
  name: string;
  severity: "high" | "warning";
  reason: "invisible character" | "bidi control";
}

const HIDDEN_CHARS: ReadonlyMap<number, HiddenInfo> = new Map<number, HiddenInfo>([
  [0x200b, { name: "ZERO WIDTH SPACE", severity: "warning", reason: "invisible character" }],
  [0x200c, { name: "ZERO WIDTH NON-JOINER", severity: "warning", reason: "invisible character" }],
  [0x200d, { name: "ZERO WIDTH JOINER", severity: "warning", reason: "invisible character" }],
  [0x2060, { name: "WORD JOINER", severity: "warning", reason: "invisible character" }],
  [0xfeff, { name: "ZERO WIDTH NO-BREAK SPACE", severity: "warning", reason: "invisible character" }],
  [0x00ad, { name: "SOFT HYPHEN", severity: "warning", reason: "invisible character" }],
  [0x202a, { name: "LEFT-TO-RIGHT EMBEDDING", severity: "high", reason: "bidi control" }],
  [0x202b, { name: "RIGHT-TO-LEFT EMBEDDING", severity: "high", reason: "bidi control" }],
  [0x202c, { name: "POP DIRECTIONAL FORMATTING", severity: "high", reason: "bidi control" }],
  [0x202d, { name: "LEFT-TO-RIGHT OVERRIDE", severity: "high", reason: "bidi control" }],
  [0x202e, { name: "RIGHT-TO-LEFT OVERRIDE", severity: "high", reason: "bidi control" }],
  [0x2066, { name: "LEFT-TO-RIGHT ISOLATE", severity: "high", reason: "bidi control" }],
  [0x2067, { name: "RIGHT-TO-LEFT ISOLATE", severity: "high", reason: "bidi control" }],
  [0x2068, { name: "FIRST STRONG ISOLATE", severity: "high", reason: "bidi control" }],
  [0x2069, { name: "POP DIRECTIONAL ISOLATE", severity: "high", reason: "bidi control" }],
  [0x200e, { name: "LEFT-TO-RIGHT MARK", severity: "high", reason: "bidi control" }],
  [0x200f, { name: "RIGHT-TO-LEFT MARK", severity: "high", reason: "bidi control" }],
  [0x061c, { name: "ARABIC LETTER MARK", severity: "high", reason: "bidi control" }],
]);

type EntityKind = "email" | "url" | "domain";

interface EntityMatch {
  start: number;
  end: number;
  token: string;
  kind: EntityKind;
}

interface Span {
  start: number;
  end: number;
}

function formatCodePoint(cp: number): string {
  return "U+" + cp.toString(16).toUpperCase().padStart(4, "0");
}

function buildContext(cps: readonly string[], index: number): string {
  const start = Math.max(0, index - CONTEXT_RADIUS);
  const end = Math.min(cps.length, index + CONTEXT_RADIUS + 1);
  return cps.slice(start, end).join("");
}

function trimTrailingPunctuation(value: string): string {
  return value.replace(/[).,;:!?'"\]]+$/, "");
}

function collectEntities(input: string): EntityMatch[] {
  const matches: EntityMatch[] = [];
  const strongSpans: Span[] = [];

  URL_RE.lastIndex = 0;
  let match: RegExpExecArray | null = URL_RE.exec(input);
  while (match !== null) {
    const raw = match[0];
    const token = trimTrailingPunctuation(raw);
    if (token.length > 0) {
      const start = match.index;
      const end = start + token.length;
      matches.push({ start, end, token, kind: "url" });
      strongSpans.push({ start, end });
    }
    if (raw.length === 0) URL_RE.lastIndex += 1;
    match = URL_RE.exec(input);
  }

  EMAIL_RE.lastIndex = 0;
  match = EMAIL_RE.exec(input);
  while (match !== null) {
    const token = match[0];
    if (token.length > 0) {
      const start = match.index;
      const end = start + token.length;
      matches.push({ start, end, token, kind: "email" });
      strongSpans.push({ start, end });
    }
    if (token.length === 0) EMAIL_RE.lastIndex += 1;
    match = EMAIL_RE.exec(input);
  }

  DOMAIN_RE.lastIndex = 0;
  match = DOMAIN_RE.exec(input);
  while (match !== null) {
    const token = match[0];
    const start = match.index;
    const end = start + token.length;
    const insideStrong = strongSpans.some(
      (span) => start >= span.start && end <= span.end,
    );
    if (token.length > 0 && !insideStrong) {
      matches.push({ start, end, token, kind: "domain" });
    }
    if (token.length === 0) DOMAIN_RE.lastIndex += 1;
    match = DOMAIN_RE.exec(input);
  }

  matches.sort((a, b) => a.start - b.start || b.end - a.end);
  return matches;
}

function hostFromToken(token: string, kind: EntityKind): string {
  let raw = token;
  if (kind === "url") {
    raw = raw.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
    const slash = raw.search(/[/?#]/);
    if (slash >= 0) raw = raw.slice(0, slash);
  } else if (kind === "email") {
    const at = raw.lastIndexOf("@");
    raw = at >= 0 ? raw.slice(at + 1) : "";
  }
  const at = raw.lastIndexOf("@");
  if (at >= 0) raw = raw.slice(at + 1);
  raw = raw.replace(/:\d+$/, "");
  raw = raw.replace(/\.+$/, "");
  return raw.toLowerCase();
}

function isUsableHost(host: string): boolean {
  if (host.length === 0) return false;
  if (/\s/.test(host) || host.includes("/")) return false;
  const labels = host.split(".");
  if (labels.length < 2) return false;
  return labels.every((label) => label.length > 0);
}

function skeletonOfLabel(label: string): string {
  let out = "";
  for (const ch of label) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    const confusable: ConfusableEntry | undefined = confusableFor(cp);
    if (confusable) {
      out += confusable.looksLike.toLowerCase();
    } else {
      const script = scriptOfCodePoint(cp);
      out += script === "Latin" ? ch.toLowerCase() : ch;
    }
  }
  return out;
}

function labelIsMixedLatin(label: string): boolean {
  let hasLatin = false;
  let hasMixable = false;
  for (const ch of label) {
    if (!LETTER_RE.test(ch)) continue;
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    const script = scriptOfCodePoint(cp);
    if (script === "Latin") hasLatin = true;
    else if (MIXABLE_SCRIPTS.has(script)) hasMixable = true;
  }
  return hasLatin && hasMixable;
}

function countConfusables(label: string): number {
  let count = 0;
  for (const ch of label) {
    const cp = ch.codePointAt(0);
    if (cp !== undefined && confusableFor(cp)) count += 1;
  }
  return count;
}

export function analyzeHomoglyphs(
  input: string,
  options: AnalyzeOptions = {},
): AnalyzeResult {
  const maxBytes = options.maxBytes ?? MAX_INPUT_BYTES;
  const requestedMaxFindings = options.maxFindings ?? DEFAULT_MAX_FINDINGS;
  const maxFindings = Number.isFinite(requestedMaxFindings)
    ? Math.max(0, Math.floor(requestedMaxFindings))
    : DEFAULT_MAX_FINDINGS;

  const byteLength = new TextEncoder().encode(input).length;
  if (byteLength > maxBytes) {
    return { status: "too-large", byteLength, maxBytes };
  }
  if (input.trim().length === 0) {
    return { status: "empty-input" };
  }

  const cps = Array.from(input);
  const utf16ToCp: number[] = new Array<number>(input.length + 1).fill(0);
  let utf16Pos = 0;
  for (let i = 0; i < cps.length; i++) {
    const len = cps[i].length;
    for (let j = 0; j < len; j++) utf16ToCp[utf16Pos + j] = i;
    utf16Pos += len;
  }
  utf16ToCp[input.length] = cps.length;

  const findings: Finding[] = [];
  const seen = new Set<string>();
  const warnings: string[] = [];
  const addFinding = (finding: Finding, key: string): void => {
    if (seen.has(key)) return;
    seen.add(key);
    findings.push(finding);
  };

  const scriptCounts = new Map<ScriptName, number>();
  let invisibleCount = 0;

  for (let i = 0; i < cps.length; i++) {
    const ch = cps[i];
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    if (LETTER_RE.test(ch)) {
      const script = scriptOfCodePoint(cp);
      if (script !== "Common") {
        scriptCounts.set(script, (scriptCounts.get(script) ?? 0) + 1);
      }
    }
    const hidden = HIDDEN_CHARS.get(cp);
    if (hidden) {
      invisibleCount += 1;
      addFinding(
        {
          index: i,
          char: ch,
          codePoint: formatCodePoint(cp),
          name: hidden.name,
          script: "Common",
          looksLike: "",
          severity: hidden.severity,
          context: buildContext(cps, i),
          reason: hidden.reason,
        },
        "hidden:" + String(i),
      );
    }
  }

  let wordsWithMixedScripts = 0;
  const processWord = (indices: readonly number[]): void => {
    if (indices.length === 0) return;
    let hasLatin = false;
    let hasMixable = false;
    for (const idx of indices) {
      const ch = cps[idx];
      if (!LETTER_RE.test(ch)) continue;
      const cp = ch.codePointAt(0);
      if (cp === undefined) continue;
      const script = scriptOfCodePoint(cp);
      if (script === "Latin") hasLatin = true;
      else if (MIXABLE_SCRIPTS.has(script)) hasMixable = true;
    }
    if (!hasLatin || !hasMixable) return;
    wordsWithMixedScripts += 1;
    for (const idx of indices) {
      const ch = cps[idx];
      const cp = ch.codePointAt(0);
      if (cp === undefined) continue;
      const confusable = confusableFor(cp);
      if (!confusable) continue;
      addFinding(
        {
          index: idx,
          char: ch,
          codePoint: formatCodePoint(cp),
          name: confusable.name,
          script: confusable.script,
          looksLike: confusable.looksLike,
          severity: "high",
          context: buildContext(cps, idx),
          reason: "mixed-script word",
        },
        "word:" + String(idx),
      );
    }
  };

  let currentWord: number[] = [];
  for (let i = 0; i < cps.length; i++) {
    if (WORD_CHAR_RE.test(cps[i])) {
      currentWord.push(i);
    } else {
      processWord(currentWord);
      currentWord = [];
    }
  }
  processWord(currentWord);

  const domains: DomainReport[] = [];
  const seenHosts = new Set<string>();

  for (const entity of collectEntities(input)) {
    const host = hostFromToken(entity.token, entity.kind);
    if (!isUsableHost(host) || seenHosts.has(host)) continue;
    seenHosts.add(host);

    const tokenStartCp = utf16ToCp[entity.start] ?? 0;

    const labels = host.split(".");
    const punycode = labels.some((label) => label.startsWith("xn--"));
    const decodedLabels: Array<string | null> = [];
    let decodeFailed = false;
    let domainFindings = 0;

    for (const label of labels) {
      if (label.startsWith("xn--")) {
        const decoded = decodePunycodeLabel(label);
        if (decoded.ok) {
          decodedLabels.push(decoded.unicode);
        } else {
          decodedLabels.push(null);
          decodeFailed = true;
          warnings.push(
            'Could not decode punycode label "' +
              label +
              '" in "' +
              entity.token +
              '": ' +
              decoded.message,
          );
        }
      } else {
        decodedLabels.push(label);
      }
    }

    const unicode =
      punycode && !decodeFailed
        ? decodedLabels.map((label) => label ?? "").join(".")
        : null;

    const skeletonLabels = labels.map((label, index) => {
      if (label.startsWith("xn--")) {
        const decodedLabel = decodedLabels[index];
        return skeletonOfLabel(decodedLabel ?? label);
      }
      return skeletonOfLabel(label);
    });
    const looksLike = skeletonLabels.join(".");

    if (punycode) {
      labels.forEach((label, labelIndex) => {
        if (!label.startsWith("xn--")) return;
        const decodedLabel = decodedLabels[labelIndex];
        if (!decodedLabel) return;
        let charInLabel = 0;
        for (const ch of decodedLabel) {
          const cp = ch.codePointAt(0);
          if (cp === undefined) continue;
          const confusable = confusableFor(cp);
          if (confusable) {
            domainFindings += 1;
            addFinding(
              {
                index: tokenStartCp,
                char: ch,
                codePoint: formatCodePoint(cp),
                name: confusable.name,
                script: confusable.script,
                looksLike: confusable.looksLike,
                severity: "high",
                context: entity.token,
                reason: "punycode domain",
              },
              "domain:" +
                host +
                ":" +
                String(labelIndex) +
                ":" +
                String(charInLabel),
            );
          } else {
            const script = scriptOfCodePoint(cp);
            if (cp > 0x7f && script !== "Common" && script !== "Latin") {
              domainFindings += 1;
              addFinding(
                {
                  index: tokenStartCp,
                  char: ch,
                  codePoint: formatCodePoint(cp),
                  name: "NON-LATIN LETTER IN PUNYCODE LABEL",
                  script,
                  looksLike: "",
                  severity: "high",
                  context: entity.token,
                  reason: "punycode domain",
                },
                "domain:" +
                  host +
                  ":" +
                  String(labelIndex) +
                  ":" +
                  String(charInLabel),
              );
            }
          }
          charInLabel += 1;
        }
      });
    } else {
      for (const label of labels) {
        if (labelIsMixedLatin(label)) {
          domainFindings += countConfusables(label);
        }
      }
    }

    domains.push({
      token: entity.token,
      host,
      punycode,
      unicode,
      looksLike,
      findings: domainFindings,
    });
  }

  findings.sort(
    (a, b) =>
      a.index - b.index ||
      a.reason.localeCompare(b.reason) ||
      a.codePoint.localeCompare(b.codePoint),
  );

  const totalFindings = findings.length;
  let risk: RiskLevel = "none";
  if (findings.some((finding) => finding.severity === "high")) {
    risk = "high";
  } else if (findings.some((finding) => finding.severity === "warning")) {
    risk = "medium";
  } else if (totalFindings > 0) {
    risk = "low";
  }

  if (findings.length > maxFindings) {
    findings.length = maxFindings;
    warnings.push(
      "Findings truncated to the first " +
        String(maxFindings) +
        " of " +
        String(totalFindings) +
        ".",
    );
  }

  const summary =
    totalFindings === 0
      ? "No mixed-script confusable characters or invisible controls found."
      : "Found " +
        String(totalFindings) +
        " finding" +
        (totalFindings === 1 ? "" : "s") +
        "; risk " +
        risk +
        ".";

  const scriptsDetected: ScriptCount[] = Array.from(scriptCounts.entries())
    .map(([script, count]) => ({ script, count }))
    .sort(
      (a, b) => b.count - a.count || a.script.localeCompare(b.script),
    );

  const result: AnalyzeSuccess = {
    status: "success",
    findings,
    scriptsDetected,
    wordsWithMixedScripts,
    domains,
    invisibleCount,
    risk,
    summary,
    warnings,
  };
  return result;
}