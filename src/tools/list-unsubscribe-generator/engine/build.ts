/**
 * List-Unsubscribe Generator engine — pure RFC 8058 header synthesis from
 * one or more unsubscribe URIs. Literal validation only: no endpoint is
 * contacted and nothing is sent anywhere.
 */

export type UnsubscribeUriKind = "mailto" | "https" | "http" | "invalid";

export interface UnsubscribeUriCheck {
  uri: string;
  kind: UnsubscribeUriKind;
  reason: string;
}

export interface UnsubscribeBuildResult {
  /** Angle-bracket, comma-joined value for the List-Unsubscribe header. */
  listUnsubscribe: string;
  /** Present only when at least one https URI exists. */
  listUnsubscribePost: string | null;
  checks: UnsubscribeUriCheck[];
  errors: string[];
  warnings: string[];
  httpsCount: number;
  mailtoCount: number;
  httpCount: number;
}

export const ONE_CLICK_HEADER_VALUE = "List-Unsubscribe=One-Click";

const MAILTO_RE = /^mailto:[^\s@]+@[^\s@]+\.[^\s@]{2,}(\?[^\s]*)?$/i;

/** Validates one URI and classifies it; invalid entries carry a reason. */
export function checkUnsubscribeUri(raw: string): UnsubscribeUriCheck {
  const uri = raw.trim();
  if (uri === "") {
    return { uri, kind: "invalid", reason: "empty entry" };
  }
  if (/^mailto:/i.test(uri)) {
    return MAILTO_RE.test(uri)
      ? { uri, kind: "mailto", reason: "" }
      : { uri, kind: "invalid", reason: "mailto: needs a valid destination address" };
  }
  if (/^https?:\/\//i.test(uri)) {
    let parsed: URL;
    try {
      parsed = new URL(uri);
    } catch {
      return { uri, kind: "invalid", reason: "not a parseable URL" };
    }
    if (parsed.protocol === "https:") {
      return { uri, kind: "https", reason: "" };
    }
    return { uri, kind: "http", reason: "http:// — RFC 8058 one-click POST requires https://" };
  }
  return { uri, kind: "invalid", reason: "must be a mailto: URI or an http(s):// URL" };
}

export function buildListUnsubscribe(uris: readonly string[]): UnsubscribeBuildResult {
  const checks = uris.map(checkUnsubscribeUri);
  const errors: string[] = [];
  const warnings: string[] = [];

  const valid = checks.filter((check) => check.kind !== "invalid");
  for (const check of checks) {
    if (check.kind === "invalid") errors.push(`${check.reason}: "${check.uri}"`);
  }

  const mailtoCount = valid.filter((check) => check.kind === "mailto").length;
  const httpsCount = valid.filter((check) => check.kind === "https").length;
  const httpCount = valid.filter((check) => check.kind === "http").length;

  if (httpCount > 0) {
    warnings.push(
      "http:// URLs were accepted, but RFC 8058 one-click unsubscription only works over https:// — switch those endpoints before relying on the List-Unsubscribe-Post header.",
    );
  }
  if (httpsCount === 0 && mailtoCount > 0) {
    warnings.push(
      "mailto-only lists cannot do one-click: the List-Unsubscribe-Post header is omitted because RFC 8058 requires an https:// URL for the POST form.",
    );
  }
  if (valid.length > 0) {
    warnings.push(
      "ToolHub cannot verify that an endpoint actually honors one-click POSTs (or that the mailto address processes them) — send yourself a test message and try the unsubscribe flow.",
    );
  }

  const listUnsubscribe = valid.map((check) => `<${check.uri}>`).join(", ");
  const listUnsubscribePost = httpsCount > 0 ? ONE_CLICK_HEADER_VALUE : null;

  return {
    listUnsubscribe,
    listUnsubscribePost,
    checks,
    errors,
    warnings,
    httpsCount,
    mailtoCount,
    httpCount,
  };
}
