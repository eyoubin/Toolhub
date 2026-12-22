/**
 * List Cleaner engine — mailing-list hygiene for pasted text.
 *
 * Line-level operations (trim, drop empties, dedupe, sort) plus extraction
 * of emails / URLs / domains from messy prose or raw text, and a structural
 * email check that flags what a sender would bounce. Pure functions.
 */

export type SortMode = "keep" | "asc" | "desc" | "length";

export interface CleanOptions {
  trim: boolean;
  dropEmpty: boolean;
  dedupe: boolean;
  sort: SortMode;
}

export const DEFAULT_CLEAN_OPTIONS: CleanOptions = {
  trim: true,
  dropEmpty: true,
  dedupe: true,
  sort: "keep",
};

export interface CleanResult {
  lines: string[];
  inputCount: number;
  outputCount: number;
  removedDuplicates: number;
  removedEmpty: number;
}

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const URL_RE = /https?:\/\/[^\s<>"')\]]+/gi;
const DOMAIN_RE = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\b/gi;

export function extractEmails(text: string): string[] {
  return Array.from(new Set(text.match(EMAIL_RE) ?? []));
}

export function extractUrls(text: string): string[] {
  // Trailing sentence punctuation is not part of the URL.
  const matches = (text.match(URL_RE) ?? []).map((url) =>
    url.replace(/[.,;:!?]+$/, ""),
  );
  return Array.from(new Set(matches));
}

export function extractDomains(text: string): string[] {
  const fromUrls = extractUrls(text).map((url) => {
    try {
      return new URL(url).hostname;
    } catch {
      return "";
    }
  });
  const candidates = [...fromUrls, ...(text.match(DOMAIN_RE) ?? [])].filter(Boolean);
  return Array.from(
    new Set(
      candidates
        .map((domain) => domain.toLowerCase().replace(/^www\./, ""))
        .filter((domain) => domain.includes(".")),
    ),
  );
}

/** Trim, drop empties, dedupe (case-insensitive) and sort. */
export function cleanLines(rawLines: string[], options: CleanOptions): CleanResult {
  const inputCount = rawLines.length;
  let removedEmpty = 0;
  let removedDuplicates = 0;
  const seen = new Set<string>();
  const kept: string[] = [];

  for (const raw of rawLines) {
    const line = options.trim ? raw.trim() : raw;
    if (options.dropEmpty && line.length === 0) {
      removedEmpty += 1;
      continue;
    }
    if (options.dedupe) {
      const key = line.toLowerCase();
      if (seen.has(key)) {
        removedDuplicates += 1;
        continue;
      }
      seen.add(key);
    }
    kept.push(line);
  }

  switch (options.sort) {
    case "asc":
      kept.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
      break;
    case "desc":
      kept.sort((a, b) => b.localeCompare(a, undefined, { sensitivity: "base" }));
      break;
    case "length":
      kept.sort((a, b) => a.length - b.length);
      break;
    default:
      break;
  }

  return {
    lines: kept,
    inputCount,
    outputCount: kept.length,
    removedDuplicates,
    removedEmpty,
  };
}

export interface EmailCheck {
  email: string;
  valid: boolean;
  reason: string;
}

const LOCAL_RE = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i;
const DOMAIN_PART_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

/**
 * Structural check of an email address: one @, non-empty local part of
 * at most 64 chars in dot-atom form (no leading/trailing/doubled dots),
 * domain labels of 1-63 chars without leading or trailing hyphens, and a
 * final TLD of at least two characters. This is syntax only — not a
 * deliverability test.
 */
export function checkEmail(raw: string): EmailCheck {
  const email = raw.trim();
  if (!email) return { email, valid: false, reason: "empty" };
  if (/\s/.test(email)) return { email, valid: false, reason: "contains whitespace" };
  if (email.length > 254) return { email, valid: false, reason: "longer than 254 characters" };

  const at = email.lastIndexOf("@");
  if (at <= 0) return { email, valid: false, reason: "missing local part" };
  if (at !== email.indexOf("@")) return { email, valid: false, reason: "more than one @" };

  const local = email.slice(0, at);
  const domain = email.slice(at + 1);

  if (local.length > 64) return { email, valid: false, reason: "local part exceeds 64 characters" };
  if (local.startsWith(".") || local.endsWith(".")) {
    return { email, valid: false, reason: "local part starts or ends with a dot" };
  }
  if (local.includes("..")) return { email, valid: false, reason: "consecutive dots in local part" };
  if (!LOCAL_RE.test(local)) return { email, valid: false, reason: "illegal character in local part" };

  if (!domain.includes(".")) return { email, valid: false, reason: "domain has no dot" };
  if (domain.startsWith(".") || domain.endsWith(".")) {
    return { email, valid: false, reason: "domain starts or ends with a dot" };
  }
  if (domain.includes("..")) return { email, valid: false, reason: "consecutive dots in domain" };

  const labels = domain.split(".");
  for (const label of labels) {
    if (!DOMAIN_PART_RE.test(label)) {
      return { email, valid: false, reason: `invalid domain label "${label}"` };
    }
  }
  const tld = labels[labels.length - 1] as string;
  if (/^\d+$/.test(tld)) return { email, valid: false, reason: "numeric TLD" };
  if (tld.length < 2) return { email, valid: false, reason: "TLD too short" };

  return { email, valid: true, reason: "" };
}

export interface ValidateResult {
  valid: string[];
  invalid: EmailCheck[];
  duplicates: number;
  total: number;
}

/** Dedupe by full address (case-insensitive) and flag invalid syntax. */
export function validateEmails(rawLines: string[]): ValidateResult {
  const seen = new Set<string>();
  const valid: string[] = [];
  const invalid: EmailCheck[] = [];
  let duplicates = 0;

  for (const raw of rawLines) {
    const email = raw.trim();
    if (!email) continue;
    const check = checkEmail(email);
    if (!check.valid) {
      invalid.push(check);
      continue;
    }
    const key = email.toLowerCase();
    if (seen.has(key)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);
    valid.push(email);
  }

  return { valid, invalid, duplicates, total: valid.length + invalid.length + duplicates };
}

/**
 * Gmail-style canonical form: dots are ignored and everything after the
 * first +/- is dropped for gmail.com and googlemail.com. Lets a list
 * dedupe anika@, anika+newsletter@ and an.ika@ to one mailbox.
 */
export function normalizeGmail(address: string): string {
  const at = address.lastIndexOf("@");
  if (at <= 0) return address.toLowerCase();
  const local = address.slice(0, at);
  const domain = address.slice(at + 1).toLowerCase();
  if (domain !== "gmail.com" && domain !== "googlemail.com") {
    return `${local.toLowerCase()}@${domain}`;
  }
  const cleaned = local.toLowerCase().split("+")[0] ?? local;
  return `${cleaned.replace(/\./g, "")}@gmail.com`;
}

/** One address per line — what most ESP importers want. */
export function toPlainList(lines: string[]): string {
  return lines.join("\n");
}

/** One address per line, CRLF, for Windows-targeted imports. */
export function toCrlfList(lines: string[]): string {
  return lines.join("\r\n");
}

/** quoted one-per-line CSV */
export function toQuotedCsv(lines: string[]): string {
  return lines
    .map((line) => `"${line.replace(/"/g, '""')}"`)
    .join("\n");
}
