/**
 * CAA Record Builder engine - pure RFC 8659 record synthesis from form
 * fields. No DNS is queried: CA identifiers, parameters, and iodef
 * destinations are validated as literal text only.
 */

export type CaaKnownTag = "issue" | "issuewild" | "iodef";

export const CAA_TAGS: readonly CaaKnownTag[] = ["issue", "issuewild", "iodef"];

export const CAA_FLAG_CRITICAL = 128;

const TAG_RE = /^[a-z0-9]{1,15}$/i;
const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const PARAM_KEY_RE = /^[a-z0-9][a-z0-9_-]*$/i;
const MAILBOX_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONTROL_RE = /[\x00-\x1f\x7f]/;

export interface CaaProviderPreset {
  id: string;
  /** Public CA name used in the provider's documentation. */
  provider: string;
  tag: "issue";
  /** CA domain identifier; confirm it in current provider docs before use. */
  value: string;
}

/**
 * Editorial starting points only. These are not endorsements and are not
 * verified against live CA documentation by this tool.
 */
export const CAA_PRESETS: readonly CaaProviderPreset[] = [
  { id: "letsencrypt", provider: "Let's Encrypt", tag: "issue", value: "letsencrypt.org" },
  { id: "digicert", provider: "DigiCert", tag: "issue", value: "digicert.com" },
  { id: "sectigo", provider: "Sectigo", tag: "issue", value: "sectigo.com" },
  { id: "google", provider: "Google Trust Services", tag: "issue", value: "pki.goog" },
  { id: "amazon", provider: "Amazon", tag: "issue", value: "amazon.com" },
  { id: "sslcom", provider: "SSL.com", tag: "issue", value: "ssl.com" },
  { id: "zerossl", provider: "ZeroSSL", tag: "issue", value: "zerossl.com" },
  { id: "buypass", provider: "Buypass", tag: "issue", value: "buypass.com" },
];

export interface CaaRecordDraft {
  /** issue, issuewild, iodef, or a custom alphanumeric tag. */
  tag: string;
  /** Integer 0-255; 0 and 128 are the meaningful values. */
  flags: number;
  value: string;
}

export interface CaaBuildInput {
  domain: string;
  records: readonly CaaRecordDraft[];
  /** Prefix the zone text with `; CAA records for <domain>`. Default true. */
  includeComment?: boolean;
}

export interface CaaRecord {
  flags: number;
  tag: string;
  value: string;
  /** Full BIND-style zone line, including the owner name. */
  line: string;
}

export interface CaaTableRow {
  name: string;
  type: "CAA";
  flags: number;
  tag: string;
  value: string;
}

export interface CaaBuildResult {
  domain: string;
  records: CaaRecord[];
  table: CaaTableRow[];
  zoneLines: string[];
  zone: string;
  copyAll: string;
  duplicates: string[];
  errors: string[];
  warnings: string[];
  notes: string[];
  valid: boolean;
}

export function normalizeCaaTag(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateCaaTag(raw: string): string | null {
  const tag = normalizeCaaTag(raw);
  if (tag === "") return "Tag is required (issue, issuewild, iodef, or a custom token).";
  if (!TAG_RE.test(tag)) {
    return `Tag "${raw}" must be 1-15 ASCII letters or digits with no spaces or punctuation.`;
  }
  return null;
}

export function validateCaaFlags(flags: number): {
  error: string | null;
  warning: string | null;
} {
  if (!Number.isInteger(flags) || flags < 0 || flags > 255) {
    return {
      error: `Flags must be an integer from 0 to 255, found ${String(flags)}.`,
      warning: null,
    };
  }
  if (flags !== 0 && flags !== CAA_FLAG_CRITICAL) {
    return {
      error: null,
      warning: `Flags value ${flags} is unusual; RFC 8659 defines 0 (no flags) and 128 (critical), and other bits are reserved.`,
    };
  }
  return { error: null, warning: null };
}

function stripTrailingDot(value: string): string {
  return value.endsWith(".") ? value.slice(0, -1) : value;
}

/** Loose literal hostname check: dotted labels, letters/digits/hyphens. */
export function isValidIssuerDomain(raw: string): boolean {
  const value = stripTrailingDot(raw.trim());
  if (value === "" || value.length > 253) return false;
  return value.split(".").every((label) => LABEL_RE.test(label));
}

function isValidSubjectDomain(raw: string): boolean {
  const value = stripTrailingDot(raw.trim());
  if (value === "" || value.length > 253) return false;
  const labels = value.split(".");
  if (labels.length < 2) return false;
  return labels.every((label) => LABEL_RE.test(label));
}

export function normalizeCaaDomain(raw: string): string {
  return stripTrailingDot(raw.trim().toLowerCase());
}

/**
 * Validates the value of an issue or issuewild property. The first
 * semicolon-delimited segment is the CA domain identifier; later segments
 * are optional key=value parameters such as accounturi or validationmethods.
 * An empty value is valid and means no CA may issue (RFC 8659 section 4.2).
 */
export function validateIssueValue(raw: string): string[] {
  const value = raw.trim();
  if (value === "") return [];
  if (CONTROL_RE.test(value)) return ["Value contains control characters."];

  const errors: string[] = [];
  const segments = value.split(";");
  const issuer = (segments[0] ?? "").trim();

  if (issuer === "") {
    errors.push("CA domain identifier is missing before the ';' parameters.");
  } else if (!isValidIssuerDomain(issuer)) {
    errors.push(
      `"${issuer}" is not a valid CA domain identifier (expected something like letsencrypt.org).`,
    );
  }

  for (const rawParam of segments.slice(1)) {
    const param = rawParam.trim();
    if (param === "") {
      errors.push("Empty parameter after ';'; expected a key=value pair.");
      continue;
    }
    const equals = param.indexOf("=");
    if (equals <= 0) {
      errors.push(`Parameter "${param}" must be a key=value pair.`);
      continue;
    }
    const key = param.slice(0, equals).trim();
    const paramValue = param.slice(equals + 1).trim();
    if (!PARAM_KEY_RE.test(key)) {
      errors.push(`Parameter name "${key}" must use letters, digits, hyphens, or underscores.`);
    } else if (paramValue === "") {
      errors.push(`Parameter "${key}" needs a value after '='.`);
    } else if (CONTROL_RE.test(paramValue)) {
      errors.push(`Parameter "${key}" contains control characters.`);
    }
  }

  return errors;
}

export function validateIodefValue(raw: string): string[] {
  const value = raw.trim();
  if (value === "") return ["iodef needs a mailto: or https:// URL."];
  if (CONTROL_RE.test(value)) return ["iodef URL contains control characters."];

  const lower = value.toLowerCase();
  if (lower.startsWith("mailto:")) {
    const target = value.slice("mailto:".length).split("?")[0] ?? "";
    const addresses = target
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry !== "");
    if (addresses.length === 0 || !addresses.every((entry) => MAILBOX_RE.test(entry))) {
      return [`"${value}" is not a valid mailto: destination for CAA reports.`];
    }
    return [];
  }

  if (lower.startsWith("https://")) {
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" || url.hostname === "") {
        return [`"${value}" is not a valid https:// URL for CAA reports.`];
      }
      return [];
    } catch {
      return [`"${value}" is not a valid https:// URL for CAA reports.`];
    }
  }

  return [`iodef URL must start with mailto: or https://, found "${value}".`];
}

export function escapeCaaValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function csvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function caaRowsToCsv(rows: readonly CaaTableRow[]): string {
  const lines = ["name,type,flags,tag,value"];
  for (const row of rows) {
    lines.push(
      [csvCell(row.name), row.type, String(row.flags), csvCell(row.tag), csvCell(row.value)].join(
        ",",
      ),
    );
  }
  return lines.join("\n");
}

function recordLine(domain: string, flags: number, tag: string, value: string): string {
  return `${domain}. IN CAA ${flags} ${tag} "${escapeCaaValue(value)}"`;
}

export function buildCaaRecords(input: CaaBuildInput): CaaBuildResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const notes: string[] = [];
  const duplicates: string[] = [];
  const records: CaaRecord[] = [];
  const table: CaaTableRow[] = [];
  const seen = new Set<string>();

  const domain = normalizeCaaDomain(input.domain);
  const domainValid = isValidSubjectDomain(domain);
  if (domain === "") {
    errors.push("Enter the domain this CAA record set belongs to.");
  } else if (!domainValid) {
    errors.push(`"${input.domain.trim()}" is not a valid domain name for the record owner.`);
  }

  input.records.forEach((draft, index) => {
    const position = `Record ${index + 1}`;
    const tag = normalizeCaaTag(draft.tag);
    const flagsCheck = validateCaaFlags(draft.flags);
    const tagError = validateCaaTag(draft.tag);
    const value = draft.value.trim();
    const recordErrors: string[] = [];

    if (flagsCheck.error) recordErrors.push(flagsCheck.error);
    if (tagError) recordErrors.push(tagError);

    if (!tagError) {
      if (tag === "issue" || tag === "issuewild") {
        recordErrors.push(...validateIssueValue(value));
      } else if (tag === "iodef") {
        recordErrors.push(...validateIodefValue(value));
      } else if (value === "") {
        warnings.push(`${position}: custom tag "${tag}" has an empty value.`);
      }
    }

    if (recordErrors.length > 0) {
      for (const message of recordErrors) {
        errors.push(`${position}${tag ? ` (${tag})` : ""}: ${message}`);
      }
      return;
    }

    if (flagsCheck.warning) warnings.push(`${position} (${tag}): ${flagsCheck.warning}`);

    if (tag === "issue" && value === "") {
      notes.push(
        `${position}: empty issue value means no CA may issue certificates for this domain (RFC 8659).`,
      );
    }
    if (tag === "issuewild" && value === "") {
      notes.push(
        `${position}: empty issuewild value means no CA may issue wildcard certificates for this domain.`,
      );
    }
    if (tag !== "issue" && tag !== "issuewild" && tag !== "iodef") {
      notes.push(
        `${position}: "${tag}" is a custom tag. CAs ignore tags they do not understand; a critical custom tag can block issuance at CAs that do not support it.`,
      );
    }

    const key = `${draft.flags}|${tag}|${value}`;
    if (seen.has(key)) {
      duplicates.push(recordLine(domain || "example.invalid", draft.flags, tag, value));
      return;
    }
    seen.add(key);

    if (!domainValid) return;

    const line = recordLine(domain, draft.flags, tag, value);
    records.push({ flags: draft.flags, tag, value, line });
    table.push({ name: `${domain}.`, type: "CAA", flags: draft.flags, tag, value });
  });

  if (duplicates.length > 0) {
    warnings.push(
      `Removed ${duplicates.length} duplicate record${duplicates.length === 1 ? "" : "s"}; each unique record is published once.`,
    );
  }

  const hasIssue = records.some((record) => record.tag === "issue");
  const hasIssuewild = records.some((record) => record.tag === "issuewild");
  const hasIodef = records.some((record) => record.tag === "iodef");

  if (hasIodef && !hasIssue && !hasIssuewild) {
    warnings.push(
      "This record set only receives CAA reports (iodef); it does not restrict certificate issuance. Add an issue or issuewild record to authorize a CA.",
    );
  }
  if (hasIssue && !hasIssuewild) {
    notes.push(
      "No issuewild record: wildcard issuance falls back to the issue policy per RFC 8659. Add issuewild only if wildcard certificates should follow different rules.",
    );
  }
  if (!hasIssue && !hasIssuewild && !hasIodef && input.records.length === 0 && domainValid) {
    notes.push("Add an issue, issuewild, or iodef record to start building the CAA record set.");
  }

  const zoneLines = records.map((record) => record.line);
  const comment =
    input.includeComment !== false && domainValid ? `; CAA records for ${domain}` : "";
  const zone = [comment, zoneLines.join("\n")].filter((part) => part !== "").join("\n");

  return {
    domain,
    records,
    table,
    zoneLines,
    zone,
    copyAll: zone,
    duplicates,
    errors,
    warnings,
    notes,
    valid: errors.length === 0,
  };
}
