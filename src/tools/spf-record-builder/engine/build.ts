/**
 * SPF Record Builder engine — pure record synthesis from user-supplied
 * mechanisms. Literal syntax checks only (RFC 7208 shapes): NO DNS is
 * queried and nothing is verified to exist. The lookup count reads the
 * draft text; it is never a live check.
 */

export type SpfQualifier = "+" | "-" | "~" | "?";

export type SpfMechanismType =
  | "ip4"
  | "ip6"
  | "include"
  | "a"
  | "mx"
  | "exists"
  | "ptr";

export const SPF_MECHANISM_TYPES: readonly SpfMechanismType[] = [
  "ip4",
  "ip6",
  "include",
  "a",
  "mx",
  "exists",
  "ptr",
];

export const LOOKUP_MECHANISM_TYPES: readonly SpfMechanismType[] = [
  "include",
  "a",
  "mx",
  "exists",
  "ptr",
];

export const LOOKUP_LIMIT = 10;
export const TXT_STRING_LIMIT = 255;

export interface SpfMechanismDraft {
  type: SpfMechanismType;
  /** value portion without the type prefix: address, domain, or domain/prefix */
  value: string;
}

export interface SpfBuildInput {
  mechanisms: readonly SpfMechanismDraft[];
  allQualifier: SpfQualifier;
  redirect?: string;
}

export interface SpfBuildResult {
  record: string;
  recordLength: number;
  lookupCount: number;
  lookupLimit: number;
  overBudget: boolean;
  duplicates: string[];
  errors: string[];
  warnings: string[];
  valid: boolean;
}

const LABEL_RE = /^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$/i;

/** Literal hostname check: dotted labels, at least one dot, alphabetic TLD = 2. */
export function isValidHostname(value: string): boolean {
  const host = value.toLowerCase();
  if (host.length === 0 || host.length > 253) return false;
  if (!host.includes(".")) return false;
  const labels = host.split(".");
  const tld = labels[labels.length - 1] ?? "";
  if (!/^[a-z]{2,63}$/.test(tld)) return false;
  return labels.every((label) => LABEL_RE.test(label));
}

/** Literal IPv4 check: four octets 0-255, optional /0-32 prefix. */
export function isValidIp4WithPrefix(value: string): boolean {
  const [addr, prefix, extra] = value.split("/");
  if (prefix !== undefined) {
    if (extra !== undefined) return false;
    if (!/^\d{1,2}$/.test(prefix) || Number(prefix) > 32) return false;
  }
  const octets = (addr ?? "").split(".");
  if (octets.length !== 4) return false;
  return octets.every(
    (octet) => /^\d{1,3}$/.test(octet) && Number(octet) <= 255 && (octet.length === 1 || octet[0] !== "0"),
  );
}

/** Literal IPv6 check (compressed form allowed, embedded IPv4 allowed). */
export function isValidIp6WithPrefix(value: string): boolean {
  const [addr, prefix, extra] = value.split("/");
  if (prefix !== undefined) {
    if (extra !== undefined) return false;
    if (!/^\d{1,3}$/.test(prefix) || Number(prefix) > 128) return false;
  }
  return isValidIp6(addr ?? "");
}

function isValidIp6(addr: string): boolean {
  if (addr.length === 0 || addr.length > 45) return false;
  const halves = addr.split("::");
  if (halves.length > 2) return false;
  const sections = halves.length === 2 ? halves : [addr];
  const countGroups = (section: string): number => {
    if (section === "") return 0;
    const groups = section.split(":");
    // An embedded IPv4 tail counts as one group.
    const last = groups[groups.length - 1] ?? "";
    if (last.includes(".")) {
      if (!isValidIp4WithPrefix(last.split("/")[0] ?? "")) return -1;
      return groups.length - 1 + 1;
    }
    return groups.length;
  };
  const left = countGroups(sections[0] ?? "");
  const right = sections[1] !== undefined ? countGroups(sections[1] ?? "") : 0;
  if (left < 0 || right < 0) return false;
  const total = left + right;
  const groupRe = /^[0-9a-f]{1,4}$/i;
  const allGroupsValid = sections.every((section) =>
    section === ""
      ? true
      : section.split(":").every((group) =>
          group.includes(".") ? true : groupRe.test(group),
        ),
  );
  if (!allGroupsValid) return false;
  if (halves.length === 2) return total <= 7;
  return total === 8;
}

/**
 * Splits an a/mx value into [domain, prefix] — the domain may be empty
 * (bare `a` or `mx`, current domain) and a prefix of 0-32 may follow.
 */
function parseDomainPrefix(
  value: string,
): { domain: string; prefix: number | null } | null {
  if (value.startsWith("/")) {
    const prefix = Number(value.slice(1));
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return null;
    return { domain: "", prefix };
  }
  const slash = value.indexOf("/");
  if (slash < 0) {
    return isValidHostname(value) ? { domain: value, prefix: null } : null;
  }
  const domain = value.slice(0, slash);
  const prefix = Number(value.slice(slash + 1));
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return null;
  if (!isValidHostname(domain)) return null;
  return { domain, prefix };
}

function validateMechanism(draft: SpfMechanismDraft): string | null {
  const value = draft.value.trim();
  switch (draft.type) {
    case "ip4":
      return isValidIp4WithPrefix(value)
        ? null
        : `ip4 needs a literal IPv4 address (0-255 octets, optional /0-32 prefix) — found "${value}"`;
    case "ip6":
      return isValidIp6WithPrefix(value)
        ? null
        : `ip6 needs a literal IPv6 address (optional /0-128 prefix) — found "${value}"`;
    case "include":
      return isValidHostname(value)
        ? null
        : `include needs a hostname with a dot — found "${value}"`;
    case "a":
    case "mx":
      return value === "" || parseDomainPrefix(value) !== null
        ? null
        : `${draft.type} needs an empty value (current domain) or domain + optional /0-32 prefix — found "${value}"`;
    case "exists":
      return isValidHostname(value)
        ? null
        : `exists needs a hostname — found "${value}"`;
    case "ptr":
      return value === "" || isValidHostname(value)
        ? null
        : `ptr takes an empty value or a hostname — found "${value}"`;
    default:
      return `Unknown mechanism type: ${String(draft.type)}`;
  }
}

/** Renders one draft row into its record term (no qualifier — rows are pass-scoped by the final all). */
export function renderMechanism(draft: SpfMechanismDraft): string {
  const value = draft.value.trim();
  if (draft.type === "ptr" && value === "") return "ptr";
  if (draft.type === "a" || draft.type === "mx") {
    return value === "" || value.startsWith("/") ? draft.type + value : `${draft.type}:${value}`;
  }
  return `${draft.type}:${value}`;
}

export function buildSpfRecord(input: SpfBuildInput): SpfBuildResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const duplicates: string[] = [];
  let lookupCount = 0;

  const seen = new Map<string, number>();
  const terms: string[] = [];

  for (const draft of input.mechanisms) {
    const error = validateMechanism(draft);
    if (error) {
      errors.push(error);
      continue;
    }
    const key = `${draft.type}:${draft.value.trim().toLowerCase()}`;
    const seenCount = seen.get(key) ?? 0;
    if (seenCount === 1) duplicates.push(renderMechanism(draft));
    seen.set(key, seenCount + 1);
    if ((LOOKUP_MECHANISM_TYPES as readonly string[]).includes(draft.type)) {
      lookupCount += 1;
    }
    terms.push(renderMechanism(draft));
  }

  const redirectRaw = (input.redirect ?? "").trim();
  if (redirectRaw !== "") {
    if (!isValidHostname(redirectRaw)) {
      errors.push(`redirect needs a hostname with a dot — found "${redirectRaw}"`);
    } else {
      lookupCount += 1;
      terms.push(`redirect=${redirectRaw}`);
      warnings.push(
        "Per RFC 7208 the redirect modifier is ignored by receivers when an all mechanism is present — the record below ends with all, so remove either redirect or the all qualifier.",
      );
    }
  }

  if (terms.length === 0 && errors.length === 0) {
    errors.push(
      "Add at least one mechanism (or a redirect) — an SPF record with only v=spf1 and all authorizes nothing.",
    );
    return {
      record: "",
      recordLength: 0,
      lookupCount: 0,
      lookupLimit: LOOKUP_LIMIT,
      overBudget: false,
      duplicates,
      errors,
      warnings,
      valid: false,
    };
  }

  const qualifier = input.allQualifier;
  const record = `v=spf1${terms.length > 0 ? ` ${terms.join(" ")}` : ""} ${qualifier}all`;
  const recordLength = record.length;

  if (duplicates.length > 0) {
    errors.push(
      `Duplicate mechanism${duplicates.length > 1 ? "s" : ""}: ${duplicates.join(", ")} — remove the repeats (each is evaluated twice).`,
    );
  }
  if (lookupCount > LOOKUP_LIMIT) {
    errors.push(
      `${lookupCount} of ${LOOKUP_LIMIT} lookups — over budget. RFC 7208 stops at ${LOOKUP_LIMIT} DNS-looking terms, and receivers return permerror past it; consolidate includes or use ip4 where addresses are known.`,
    );
  } else if (lookupCount >= LOOKUP_LIMIT - 2) {
    warnings.push(
      `${lookupCount} of ${LOOKUP_LIMIT} lookups — close to the ceiling; the next include added by a provider can break evaluation.`,
    );
  }
  if (qualifier === "+") {
    warnings.push(
      "+all passes every server on the internet with certainty — spoofers love it. Use ~all or -all unless you truly mean to authorize the world.",
    );
  }
  if (qualifier === "-") {
    warnings.push(
      "-all fails mismatches hard: any legitimate source you forgot (a new ESP, a backup relay) is rejected outright. Keep ~all while your source list is still settling.",
    );
  }
  if (qualifier === "?") {
    warnings.push(
      "?all is neutral — receivers treat unlisted senders as neither pass nor fail, which gives no protection.",
    );
  }
  if (input.mechanisms.some((draft) => draft.type === "ptr")) {
    warnings.push(
      "ptr is deprecated and slow (RFC 7208 §5.5 recommends against it) — it costs a lookup and most receivers skip it; prefer a, mx, or include.",
    );
  }
  if (recordLength > TXT_STRING_LIMIT) {
    warnings.push(
      `Record is ${recordLength} characters: a single TXT string tops out at ${TXT_STRING_LIMIT}, so your DNS panel must split it into multiple strings (all under ${TXT_STRING_LIMIT} characters each) that receivers concatenate — check how your panel handles multi-string TXT entries.`,
    );
  }

  return {
    record,
    recordLength,
    lookupCount,
    lookupLimit: LOOKUP_LIMIT,
    overBudget: lookupCount > LOOKUP_LIMIT,
    duplicates,
    errors,
    warnings,
    valid: errors.length === 0,
  };
}
