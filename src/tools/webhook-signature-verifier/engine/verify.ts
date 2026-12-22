export const WEBHOOK_SCHEMES = [
  "stripe",
  "github",
  "shopify",
  "generic-hmac-sha256",
  "generic-hmac-sha1",
] as const;

export type WebhookScheme = (typeof WEBHOOK_SCHEMES)[number];
export type HmacAlgorithm = "SHA-256" | "SHA-1";
export type DigestEncoding = "hex" | "base64";
export type VerificationStatus = "match" | "mismatch" | "invalid" | "old-timestamp";

export const DEFAULT_STRIPE_TOLERANCE_SECONDS = 300;

export const SCHEME_LABELS: Record<WebhookScheme, string> = {
  stripe: "Stripe",
  github: "GitHub",
  shopify: "Shopify",
  "generic-hmac-sha256": "Generic HMAC-SHA256",
  "generic-hmac-sha1": "Generic HMAC-SHA1",
};

export const SCHEME_HEADER_PLACEHOLDERS: Record<WebhookScheme, string> = {
  stripe: "t=1700000000,v1=4f...",
  github: "sha256=4f... (legacy: sha1=4f...)",
  shopify: "Base64 HMAC, for example 4f...=",
  "generic-hmac-sha256": "64-character HMAC-SHA256 hex digest",
  "generic-hmac-sha1": "40-character HMAC-SHA1 hex digest",
};

export const TIMING_SAFE_COMPARE_NOTE =
  "Comparison checks lengths first, then uses a constant-time-style loop. Browser JavaScript cannot guarantee the strict timing behavior of a native constant-time compare.";

export interface WebhookIssue {
  code: string;
  message: string;
}

export interface WebhookWarning {
  code: "empty-secret" | "old-timestamp";
  message: string;
}

export interface ParsedTimestamp {
  raw: string;
  unixSeconds: number;
}

export interface ParsedWebhookSignature {
  scheme: WebhookScheme;
  algorithm: HmacAlgorithm;
  encoding: DigestEncoding;
  signatures: readonly string[];
  timestamp: ParsedTimestamp | null;
}

export type SignatureParseResult =
  | { ok: true; value: ParsedWebhookSignature }
  | { ok: false; error: WebhookIssue };

export interface WebhookTimestampResult {
  unixSeconds: number;
  ageSeconds: number;
  toleranceSeconds: number;
  status: "fresh" | "old";
  old: boolean;
}

export interface WebhookVerificationResult {
  scheme: WebhookScheme;
  status: VerificationStatus;
  match: boolean;
  digest: string;
  formattedDigest: string;
  algorithm: HmacAlgorithm | null;
  encoding: DigestEncoding | null;
  providedSignatures: readonly string[];
  timestamp: WebhookTimestampResult | null;
  warnings: readonly WebhookWarning[];
  error: WebhookIssue | null;
}

export interface VerifyWebhookInput {
  payload: string;
  secret: string;
  scheme: WebhookScheme;
  signatureHeader: string;
  nowSeconds?: number;
  stripeToleranceSeconds?: number;
}

const encoder = new TextEncoder();

const BASE64_PATTERN =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

function parseError(code: string, message: string): SignatureParseResult {
  return { ok: false, error: { code, message } };
}

function parseHex(
  value: string,
  label: string,
  code: string,
): SignatureParseResult | null {
  if (value.length === 0 || !/^[0-9a-fA-F]+$/.test(value) || value.length % 2 !== 0) {
    return parseError(code, `${label} must be a non-empty, even-length hexadecimal string.`);
  }
  return null;
}

function parseStripe(header: string): SignatureParseResult {
  let timestampRaw: string | null = null;
  const signatures: string[] = [];

  for (const rawPart of header.split(",")) {
    const part = rawPart.trim();
    if (!part) continue;
    const separator = part.indexOf("=");
    if (separator <= 0) {
      return parseError(
        "stripe-invalid-field",
        "Stripe signature fields must use key=value pairs separated by commas, for example t=1700000000,v1=abc123.",
      );
    }
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key === "t") {
      if (timestampRaw !== null) {
        return parseError(
          "stripe-duplicate-timestamp",
          "Stripe signature header contains more than one t timestamp.",
        );
      }
      timestampRaw = value;
    } else if (key === "v1") {
      signatures.push(value);
    }
  }

  if (timestampRaw === null || timestampRaw.length === 0) {
    return parseError(
      "stripe-missing-timestamp",
      "Stripe signature header is missing the t timestamp. Expected t=1700000000,v1=<hex>.",
    );
  }
  if (!/^\d+$/.test(timestampRaw)) {
    return parseError(
      "stripe-invalid-timestamp",
      "Stripe t timestamp must contain Unix seconds as digits only.",
    );
  }
  const unixSeconds = Number(timestampRaw);
  if (!Number.isSafeInteger(unixSeconds)) {
    return parseError(
      "stripe-invalid-timestamp",
      "Stripe t timestamp is outside the safe integer range.",
    );
  }
  if (signatures.length === 0) {
    return parseError(
      "stripe-missing-v1",
      "Stripe signature header is missing a v1 HMAC-SHA256 signature.",
    );
  }

  const normalized: string[] = [];
  for (const signature of signatures) {
    const invalid = parseHex(signature, "Stripe v1 signature", "stripe-invalid-v1");
    if (invalid) return invalid;
    normalized.push(signature.toLowerCase());
  }

  return {
    ok: true,
    value: {
      scheme: "stripe",
      algorithm: "SHA-256",
      encoding: "hex",
      signatures: normalized,
      timestamp: { raw: timestampRaw, unixSeconds },
    },
  };
}

function parseGitHub(header: string): SignatureParseResult {
  const separator = header.indexOf("=");
  if (separator <= 0) {
    return parseError(
      "github-invalid-format",
      "GitHub signature must use sha256=<hex> for X-Hub-Signature-256 or sha1=<hex> for legacy X-Hub-Signature.",
    );
  }

  const prefix = header.slice(0, separator).trim().toLowerCase();
  const signature = header.slice(separator + 1).trim();
  if (prefix !== "sha256" && prefix !== "sha1") {
    return parseError(
      "github-unsupported-algorithm",
      `GitHub signature prefix "${prefix}" is not supported. Use sha256= or the legacy sha1= prefix.`,
    );
  }

  const algorithm: HmacAlgorithm = prefix === "sha256" ? "SHA-256" : "SHA-1";
  const invalid = parseHex(signature, `GitHub ${prefix} signature`, "github-invalid-hex");
  if (invalid) return invalid;

  return {
    ok: true,
    value: {
      scheme: "github",
      algorithm,
      encoding: "hex",
      signatures: [signature.toLowerCase()],
      timestamp: null,
    },
  };
}

function parseShopify(header: string): SignatureParseResult {
  if (!BASE64_PATTERN.test(header)) {
    return parseError(
      "shopify-invalid-base64",
      "Shopify signature must be valid padded base64 from the X-Shopify-Hmac-SHA256 header.",
    );
  }
  return {
    ok: true,
    value: {
      scheme: "shopify",
      algorithm: "SHA-256",
      encoding: "base64",
      signatures: [header],
      timestamp: null,
    },
  };
}

function parseGeneric(
  scheme: "generic-hmac-sha256" | "generic-hmac-sha1",
  header: string,
): SignatureParseResult {
  const label = scheme === "generic-hmac-sha256" ? "HMAC-SHA256" : "HMAC-SHA1";
  const invalid = parseHex(header, `Generic ${label} signature`, "generic-invalid-hex");
  if (invalid) return invalid;
  return {
    ok: true,
    value: {
      scheme,
      algorithm: scheme === "generic-hmac-sha256" ? "SHA-256" : "SHA-1",
      encoding: "hex",
      signatures: [header.toLowerCase()],
      timestamp: null,
    },
  };
}

export function parseSignatureHeader(
  scheme: WebhookScheme,
  signatureHeader: string,
): SignatureParseResult {
  const header = signatureHeader.trim();
  if (!header) {
    return parseError(
      "signature-header-empty",
      `Paste the ${SCHEME_LABELS[scheme]} signature header value before verifying.`,
    );
  }

  switch (scheme) {
    case "stripe":
      return parseStripe(header);
    case "github":
      return parseGitHub(header);
    case "shopify":
      return parseShopify(header);
    case "generic-hmac-sha256":
    case "generic-hmac-sha1":
      return parseGeneric(scheme, header);
  }
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64(bytes: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] as number;
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    output += alphabet[first >> 2];
    output += alphabet[((first & 3) << 4) | ((second ?? 0) >> 4)];
    output += second === undefined ? "=" : alphabet[((second & 15) << 2) | ((third ?? 0) >> 6)];
    output += third === undefined ? "=" : alphabet[third & 63];
  }
  return output;
}

export function timingSafeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

export async function computeHmacDigest(
  algorithm: HmacAlgorithm,
  secret: string,
  data: string,
  encoding: DigestEncoding,
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("WebCrypto is not available in this browser context.");
  }

  const secretBytes = encoder.encode(secret);
  const keyBytes = secretBytes.length === 0 ? new Uint8Array(64) : secretBytes;
  const key = await subtle.importKey(
    "raw",
    keyBytes as BufferSource,
    { name: "HMAC", hash: { name: algorithm } },
    false,
    ["sign"],
  );
  const signature = await subtle.sign(
    "HMAC",
    key,
    encoder.encode(data) as BufferSource,
  );
  const bytes = new Uint8Array(signature);
  return encoding === "hex" ? bytesToHex(bytes) : bytesToBase64(bytes);
}

function formattedDigest(
  scheme: WebhookScheme,
  algorithm: HmacAlgorithm,
  digest: string,
): string {
  if (scheme === "stripe") return `v1=${digest}`;
  if (scheme === "github") {
    return `${algorithm === "SHA-256" ? "sha256" : "sha1"}=${digest}`;
  }
  return digest;
}

function emptySecretWarning(secret: string): WebhookWarning[] {
  return secret.length === 0
    ? [
        {
          code: "empty-secret",
          message:
            "Empty secret: HMAC accepts it, but anyone can forge this signature. Use the provider's exact signing secret.",
        },
      ]
    : [];
}

function invalidResult(
  input: VerifyWebhookInput,
  error: WebhookIssue,
): WebhookVerificationResult {
  return {
    scheme: input.scheme,
    status: "invalid",
    match: false,
    digest: "",
    formattedDigest: "",
    algorithm: null,
    encoding: null,
    providedSignatures: [],
    timestamp: null,
    warnings: emptySecretWarning(input.secret),
    error,
  };
}

export async function verifyWebhookSignature(
  input: VerifyWebhookInput,
): Promise<WebhookVerificationResult> {
  const parsed = parseSignatureHeader(input.scheme, input.signatureHeader);
  if (!parsed.ok) return invalidResult(input, parsed.error);

  const signature = parsed.value;
  const signedData =
    signature.scheme === "stripe" && signature.timestamp
      ? `${signature.timestamp.raw}.${input.payload}`
      : input.payload;
  const digest = await computeHmacDigest(
    signature.algorithm,
    input.secret,
    signedData,
    signature.encoding,
  );

  let match = false;
  for (const candidate of signature.signatures) {
    if (timingSafeEqual(candidate, digest)) match = true;
  }

  const warnings = emptySecretWarning(input.secret);
  let timestamp: WebhookTimestampResult | null = null;

  if (signature.timestamp) {
    const fallbackNow = Math.floor(Date.now() / 1000);
    const requestedNow = input.nowSeconds ?? fallbackNow;
    const now = Number.isFinite(requestedNow) ? requestedNow : fallbackNow;
    const requestedTolerance =
      input.stripeToleranceSeconds ?? DEFAULT_STRIPE_TOLERANCE_SECONDS;
    const toleranceSeconds =
      Number.isFinite(requestedTolerance) && requestedTolerance >= 0
        ? Math.floor(requestedTolerance)
        : DEFAULT_STRIPE_TOLERANCE_SECONDS;
    const ageSeconds = Math.floor(now - signature.timestamp.unixSeconds);
    const old = ageSeconds > toleranceSeconds;
    timestamp = {
      unixSeconds: signature.timestamp.unixSeconds,
      ageSeconds,
      toleranceSeconds,
      status: old ? "old" : "fresh",
      old,
    };
    if (match && old) {
      warnings.push({
        code: "old-timestamp",
        message: `Timestamp is ${ageSeconds.toLocaleString("en-US")} seconds old, beyond the ${toleranceSeconds.toLocaleString("en-US")}-second tolerance. The signature itself is valid.`,
      });
    }
  }

  const status: VerificationStatus =
    match && timestamp?.old ? "old-timestamp" : match ? "match" : "mismatch";

  return {
    scheme: input.scheme,
    status,
    match,
    digest,
    formattedDigest: formattedDigest(input.scheme, signature.algorithm, digest),
    algorithm: signature.algorithm,
    encoding: signature.encoding,
    providedSignatures: signature.signatures,
    timestamp,
    warnings,
    error: null,
  };
}