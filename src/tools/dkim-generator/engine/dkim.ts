import {
  KEY_BITS,
  MAX_DOMAIN_LENGTH,
  MAX_SELECTOR_LENGTH,
  PUBLIC_EXPONENT,
  TXT_CHUNK,
  type DkimKeypairOptions,
  type DkimKeypairResult,
  type DkimRecordInput,
  type DkimRecordResult,
} from "./types";

const SELECTOR_PATTERN = /^[a-z0-9]([a-z0-9._-]{0,61}[a-z0-9])?$/i;
const DOMAIN_LABEL_PATTERN = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

export function normalizeSelector(selector: string): string {
  return selector.trim().toLowerCase();
}

export function normalizeDomain(domain: string): string {
  return domain.trim().toLowerCase();
}

export function validateSelector(selector: string): string | null {
  const value = selector.trim();
  if (value.length === 0) {
    return "Selector is required.";
  }
  if (/[\s\u0000-\u001f\u007f]/.test(value)) {
    return "Selector must not contain whitespace or control characters.";
  }
  if (value.length > MAX_SELECTOR_LENGTH) {
    return `Selector must be ${MAX_SELECTOR_LENGTH} characters or fewer.`;
  }
  if (!SELECTOR_PATTERN.test(value)) {
    return "Selector must start and end with a letter or digit and may contain letters, digits, dots, underscores, and hyphens.";
  }
  return null;
}

export function validateDomain(domain: string): string | null {
  const value = domain.trim();
  if (value.length === 0) {
    return "Domain is required.";
  }
  if (/[\s\u0000-\u001f\u007f]/.test(value)) {
    return "Domain must not contain whitespace or control characters.";
  }
  if (value.length > MAX_DOMAIN_LENGTH) {
    return `Domain must be ${MAX_DOMAIN_LENGTH} characters or fewer.`;
  }
  if (value.startsWith(".") || value.endsWith(".") || value.includes("..")) {
    return "Domain must contain non-empty labels separated by single dots.";
  }
  const labels = value.split(".");
  for (const label of labels) {
    if (label.length > 63) {
      return "Each domain label must be 63 characters or fewer.";
    }
    if (!DOMAIN_LABEL_PATTERN.test(label)) {
      return "Domain labels must contain only letters, digits, and hyphens, and must not start or end with a hyphen.";
    }
  }
  return null;
}

export function buildTxtRecord(publicKeyBase64: string): string {
  return `v=DKIM1; k=rsa; p=${publicKeyBase64.trim()}`;
}

export function splitTxtQuoted(record: string, chunkSize: number = TXT_CHUNK): string[] {
  if (!Number.isInteger(chunkSize) || chunkSize <= 0) {
    throw new RangeError("chunkSize must be a positive integer.");
  }
  const chunks: string[] = [];
  for (let index = 0; index < record.length; index += chunkSize) {
    chunks.push(`"${record.slice(index, index + chunkSize)}"`);
  }
  return chunks;
}

export function formatQuotedRecord(record: string, chunkSize: number = TXT_CHUNK): string {
  return splitTxtQuoted(record, chunkSize).join(" ");
}

export function buildDkimRecord({ selector, domain, publicKeyBase64 }: DkimRecordInput): DkimRecordResult {
  const selectorError = validateSelector(selector);
  if (selectorError) {
    return { ok: false, kind: "invalid-selector", message: selectorError };
  }
  const domainError = validateDomain(domain);
  if (domainError) {
    return { ok: false, kind: "invalid-domain", message: domainError };
  }
  const key = publicKeyBase64.trim();
  if (key.length === 0) {
    return { ok: false, kind: "invalid-key", message: "Public key is required." };
  }
  if (!BASE64_PATTERN.test(key) || key.length % 4 !== 0) {
    return {
      ok: false,
      kind: "invalid-key",
      message: "Public key must be valid base64 characters with correct padding.",
    };
  }
  const normalizedSelector = normalizeSelector(selector);
  const normalizedDomain = normalizeDomain(domain);
  const recordValue = buildTxtRecord(key);
  const quotedChunks = splitTxtQuoted(recordValue, TXT_CHUNK);
  return {
    ok: true,
    selector: normalizedSelector,
    domain: normalizedDomain,
    fqdn: `${normalizedSelector}._domainkey.${normalizedDomain}`,
    recordValue,
    quotedChunks,
    quotedRecord: quotedChunks.join(" "),
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  const blockSize = 0x8000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += blockSize) {
    const block = bytes.subarray(offset, offset + blockSize);
    binary += String.fromCharCode(...block);
  }
  return btoa(binary);
}

export function pemFromBytes(label: "PRIVATE KEY" | "PUBLIC KEY", der: ArrayBuffer): string {
  const base64 = bytesToBase64(new Uint8Array(der));
  const lines: string[] = [];
  for (let offset = 0; offset < base64.length; offset += 64) {
    lines.push(base64.slice(offset, offset + 64));
  }
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----\n`;
}

export async function generateDkimKeypair(
  options: DkimKeypairOptions = {},
): Promise<DkimKeypairResult> {
  const selector = options.selector ?? "mail";
  const selectorError = validateSelector(selector);
  if (selectorError) {
    return { ok: false, kind: "invalid-selector", message: selectorError };
  }
  const domain = options.domain ?? "";
  const domainError = validateDomain(domain);
  if (domainError) {
    return { ok: false, kind: "invalid-domain", message: domainError };
  }

  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    return {
      ok: false,
      kind: "unsupported",
      message:
        "This browser does not expose WebCrypto (crypto.subtle). Use a modern browser on a secure (HTTPS or localhost) connection.",
    };
  }

  try {
    const keyPair = (await subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: KEY_BITS,
        publicExponent: new Uint8Array(PUBLIC_EXPONENT),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair;

    const publicKeyDer = await subtle.exportKey("spki", keyPair.publicKey);
    const privateKeyDer = await subtle.exportKey("pkcs8", keyPair.privateKey);

    const publicKeyBase64 = bytesToBase64(new Uint8Array(publicKeyDer));
    const publicKeyPem = pemFromBytes("PUBLIC KEY", publicKeyDer);
    const privateKeyPem = pemFromBytes("PRIVATE KEY", privateKeyDer);

    const record = buildDkimRecord({ selector, domain, publicKeyBase64 });
    if (!record.ok) {
      return { ok: false, kind: "generation-failed", message: record.message };
    }

    return {
      ok: true,
      selector: record.selector,
      domain: record.domain,
      fqdn: record.fqdn,
      publicKeyBase64,
      publicKeyPem,
      privateKeyPem,
      record,
    };
  } catch (error) {
    const detail = error instanceof Error && error.message ? ` (${error.message})` : "";
    return {
      ok: false,
      kind: "generation-failed",
      message: `Key generation failed in this browser${detail}. Try again or use a different browser.`,
    };
  }
}