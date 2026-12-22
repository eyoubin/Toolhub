/**
 * SPF / DMARC record parsing for the Email DNS Analyzer. Pure functions
 * — the DNS queries live in the server module; these parsers are unit
 * tested without network.
 *
 * SPF grammar (RFC 7208): "v=spf1" followed by mechanisms
 *   [qualifier]type[:value][/cidr]
 * qualifiers: + (pass, default), - (fail), ~ (softfail), ? (neutral).
 * DNS-lookup mechanisms: include, a, mx, ptr, exists (+ redirect modifier).
 * The total lookup limit is 10.
 */

export interface SpfMechanism {
  raw: string;
  qualifier: "+" | "-" | "~" | "?";
  type: string;
  value: string;
  /** mechanisms that trigger DNS lookups (include/a/mx/ptr/exists) */
  countsLookup: boolean;
}

export interface SpfParse {
  record: string;
  mechanisms: SpfMechanism[];
  lookupCount: number;
  /** the all-mechanism policy: "-all" | "~all" | "?all" | "+all" | "none" */
  allPolicy: string;
  redirect: string | null;
  warnings: string[];
  errors: string[];
  valid: boolean;
}

const LOOKUP_TYPES = new Set(["include", "a", "mx", "ptr", "exists"]);

export function parseSpf(record: string): SpfParse {
  const parse: SpfParse = {
    record,
    mechanisms: [],
    lookupCount: 0,
    allPolicy: "none",
    redirect: null,
    warnings: [],
    errors: [],
    valid: false,
  };
  const terms = record.trim().split(/\s+/).filter(Boolean);
  if (terms.length === 0 || terms[0]?.toLowerCase() !== "v=spf1") {
    parse.errors.push("Record does not start with v=spf1 — this is not an SPF policy.");
    return parse;
  }
  parse.valid = true;

  for (const term of terms.slice(1)) {
    const lower = term.toLowerCase();
    if (lower.startsWith("redirect=")) {
      parse.redirect = term.slice("redirect=".length);
      parse.lookupCount += 1;
      continue;
    }
    if (lower.startsWith("exp=")) continue; // explanation modifier, no lookup

    let qualifier: SpfMechanism["qualifier"] = "+";
    let rest = term;
    const first = rest.charAt(0);
    if (first === "+" || first === "-" || first === "~" || first === "?") {
      qualifier = first;
      rest = rest.slice(1);
    }
    const slash = rest.indexOf("/");
    const sep = rest.indexOf(":");
    let type: string;
    let value = "";
    if (sep >= 0 && (slash < 0 || sep < slash)) {
      type = rest.slice(0, sep).toLowerCase();
      value = rest.slice(sep + 1);
    } else if (slash >= 0) {
      // bare CIDR form like "a/24" or "mx/26"
      type = rest.slice(0, slash).toLowerCase();
      value = rest.slice(slash + 1);
    } else {
      type = rest.toLowerCase();
    }
    type = type || "all";
    if (type === "all" && value) {
      parse.errors.push(`Unexpected value on all: ${term}`);
      continue;
    }
    const countsLookup = LOOKUP_TYPES.has(type);
    if (countsLookup) parse.lookupCount += 1;
    parse.mechanisms.push({ raw: term, qualifier, type, value, countsLookup });
    if (type === "all") parse.allPolicy = `${qualifier}all`;
  }

  if (parse.redirect) parse.allPolicy = "redirect";

  // Advice / warnings.
  if (parse.allPolicy === "+all") {
    parse.errors.push(
      '+all passes EVERY sender on the internet — remove it immediately (spoofers love it).',
    );
  } else if (parse.allPolicy === "?all") {
    parse.warnings.push("?all is neutral — mismatches neither pass nor fail. Use ~all or -all.");
  } else if (parse.allPolicy === "none") {
    parse.warnings.push('No "all" mechanism — unmatched senders are treated as neutral. End with ~all or -all.');
  }
  if (parse.lookupCount > 10) {
    parse.errors.push(
      `SPF requires at most 10 DNS lookups per check — this chain uses ${parse.lookupCount}. Receiving servers return permerror (receiving may break).`,
    );
  } else if (parse.lookupCount >= 8) {
    parse.warnings.push(`Lookup count ${parse.lookupCount}/10 — close to the limit; one more include can break delivery.`);
  }
  const ptr = parse.mechanisms.find((m) => m.type === "ptr");
  if (ptr) {
    parse.warnings.push("ptr is deprecated and unreliable (RFC 7208 §5.5) — replace with a/mx/include.");
  }
  return parse;
}

export interface DmarcParse {
  record: string;
  policy: string | null;
  subdomainPolicy: string | null;
  pct: number | null;
  rua: string | null;
  ruf: string | null;
  adkim: string | null;
  aspf: string | null;
  warnings: string[];
  errors: string[];
  valid: boolean;
}

const VALID_POLICIES = new Set(["none", "quarantine", "reject"]);

export function parseDmarc(record: string): DmarcParse {
  const parse: DmarcParse = {
    record,
    policy: null,
    subdomainPolicy: null,
    pct: null,
    rua: null,
    ruf: null,
    adkim: null,
    aspf: null,
    warnings: [],
    errors: [],
    valid: false,
  };
  for (const term of record.trim().split(/\s*;\s*/).filter(Boolean)) {
    const eq = term.indexOf("=");
    if (eq < 0) {
      parse.warnings.push(`Unrecognized DMARC tag: ${term.trim()}`);
      continue;
    }
    const key = term.slice(0, eq).trim().toLowerCase();
    const value = term.slice(eq + 1).trim();
    switch (key) {
      case "v":
        if (value.toUpperCase() !== "DMARC1") {
          parse.errors.push(`v must be DMARC1, found ${value}`);
        }
        break;
      case "p":
        parse.policy = value.toLowerCase();
        break;
      case "sp":
        parse.subdomainPolicy = value.toLowerCase();
        break;
      case "pct": {
        // RFC 7489 pct is an unsigned integer in the inclusive 0–100 range.
        // Number("") and Number("1.5") previously produced values that could
        // be reported as valid policy records.
        if (!/^\d+$/.test(value)) {
          parse.errors.push(`pct must be an integer from 0-100, found ${value || "(empty)"}`);
          parse.pct = null;
          break;
        }
        const pct = Number(value);
        if (!Number.isSafeInteger(pct) || pct < 0 || pct > 100) {
          parse.errors.push(`pct must be an integer from 0-100, found ${value}`);
          parse.pct = null;
          break;
        }
        parse.pct = pct;
        break;
      }
      case "rua":
        parse.rua = value;
        break;
      case "ruf":
        parse.ruf = value;
        break;
      case "adkim":
        parse.adkim = value.toLowerCase();
        break;
      case "aspf":
        parse.aspf = value.toLowerCase();
        break;
      case "fo":
        break; // failure reporting options, informational
      default:
        parse.warnings.push(`Unknown DMARC tag: ${key}`);
    }
  }
  parse.valid = parse.errors.length === 0;
  if (!parse.policy) {
    parse.errors.push("Missing required p= tag — the policy is invalid.");
    parse.valid = false;
  } else if (!VALID_POLICIES.has(parse.policy)) {
    parse.errors.push(`Invalid p=${parse.policy} — must be none, quarantine or reject.`);
    parse.valid = false;
  }
  if (parse.policy === "none") {
    parse.warnings.push(
      "p=none only monitors — nothing is enforced. Move to quarantine (pct=25 → 100) then reject.",
    );
  }
  if (parse.policy && parse.policy !== "none" && !parse.rua) {
    parse.warnings.push("No rua= aggregate reports — you are enforcing blind. Add an aggregate report address.");
  }
  parse.valid = parse.errors.length === 0;
  return parse;
}

/** DKIM selectors commonly used by ESPs — checked in order. */
export const DKIM_SELECTORS: readonly string[] = [
  "default", "google", "selector1", "selector2", "s1", "s2", "k1", "dkim",
  "mail", "mandrill", "zendesk1", "zendesk2", "everlytickey1", "everlytickey2",
  "smtp", "elasticemail", "sendgrid", "sparkpost", "mailgun", "server1",
  "dkim1024", "dkim2048", "2023060101", "cisco", "phx", "mta",
];

export function isProbablyDkimKey(record: string): boolean {
  const value = record.toLowerCase();
  return value.includes("v=dkim1") || /(^|;|\s)p=[a-z0-9+/]/i.test(record);
}
