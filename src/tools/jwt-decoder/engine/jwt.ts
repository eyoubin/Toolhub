/**
 * Decode a JWT without verifying it. The header and payload are base64url
 * JSON, so they can be read locally; the signature is only shown, never
 * checked, because verifying it needs the issuer's key.
 */

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  algorithm: string | null;
  issuedAt: Date | null;
  notBefore: Date | null;
  expiresAt: Date | null;
  expired: boolean;
  notYetValid: boolean;
  expiresInSeconds: number | null;
}

/** base64url -> UTF-8 string. Throws on invalid input. */
export function base64UrlDecode(segment: string): string {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function parseSegment(segment: string, label: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(base64UrlDecode(segment));
  } catch {
    throw new Error(`The ${label} is not valid base64url-encoded JSON.`);
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`The ${label} must be a JSON object.`);
  }
  return parsed as Record<string, unknown>;
}

function claimDate(value: unknown): Date | null {
  return typeof value === "number" && Number.isFinite(value) ? new Date(value * 1000) : null;
}

/** Decode a compact JWT. `now` is injectable for tests. */
export function decodeJwt(token: string, now: Date = new Date()): DecodedJwt {
  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    throw new Error("A JWT has three dot-separated parts: header.payload.signature.");
  }
  const [headerPart, payloadPart, signature] = parts as [string, string, string];
  const header = parseSegment(headerPart, "header");
  const payload = parseSegment(payloadPart, "payload");

  const expiresAt = claimDate(payload.exp);
  const notBefore = claimDate(payload.nbf);
  const issuedAt = claimDate(payload.iat);
  const nowMs = now.getTime();

  return {
    header,
    payload,
    signature,
    algorithm: typeof header.alg === "string" ? header.alg : null,
    issuedAt,
    notBefore,
    expiresAt,
    expired: expiresAt !== null && expiresAt.getTime() <= nowMs,
    notYetValid: notBefore !== null && notBefore.getTime() > nowMs,
    expiresInSeconds: expiresAt ? Math.round((expiresAt.getTime() - nowMs) / 1000) : null,
  };
}
