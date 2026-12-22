import type { AuthenticationInstance, ParsedEmail } from "./types";

export type { ParsedEmail } from "./types";

export interface EmailAddress {
  name: string;
  email: string;
}

export interface ReceivedHop {
  index: number;
  from: string;
  by: string;
  with: string;
  date: string;
  raw: string;
}

export interface AuthenticationResult {
  method: "spf" | "dkim" | "dmarc";
  result: string;
  reason: string;
  domain: string;
  raw: string;
}

export interface MimeAttachment {
  filename: string;
  contentType: string;
  size: number;
}

export interface ParsedEml {
  headers: Record<string, string[]>;
  from: EmailAddress[];
  to: EmailAddress[];
  cc: EmailAddress[];
  subject: string;
  date?: string;
  messageId?: string;
  received: ReceivedHop[];
  authenticationResults: AuthenticationResult[];
  text: string;
  html: string;
  attachments: MimeAttachment[];
}

interface MimePart {
  headers: Record<string, string[]>;
  body: string;
  type: string;
}

function normalize(input: string): string {
  return (typeof input === "string" ? input : String(input ?? "")).replace(/\r\n/g, "\n");
}

function splitHeaderBody(source: string): { headerBlock: string; body: string } {
  const match = /\n\s*\n/.exec(source);
  if (!match || match.index === undefined) return { headerBlock: source, body: "" };
  return {
    headerBlock: source.slice(0, match.index),
    body: source.slice(match.index + match[0].length),
  };
}

function parseHeaders(block: string): Record<string, string[]> {
  const headers: Record<string, string[]> = {};
  const unfolded = block.replace(/\n[ \t]+/g, " ");
  for (const line of unfolded.split("\n")) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (!key) continue;
    (headers[key] ??= []).push(value);
  }
  return headers;
}

function firstHeader(headers: Record<string, string[]>, name: string): string {
  return headers[name.toLowerCase()]?.[0] ?? "";
}

function parseAddresses(value: string): EmailAddress[] {
  const parts: string[] = [];
  let current = "";
  let angle = 0;
  let quote = false;
  for (const char of value) {
    if (char === '"') quote = !quote;
    if (!quote) {
      if (char === "<") angle += 1;
      if (char === ">") angle = Math.max(0, angle - 1);
      if (char === "," && angle === 0) {
        if (current.trim()) parts.push(current.trim());
        current = "";
        continue;
      }
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts.map((part) => {
    const match = /^(.*?)<([^>]+)>\s*$/.exec(part);
    if (match) {
      return {
        name: (match[1] ?? "").trim().replace(/^"|"$/g, "").trim(),
        email: (match[2] ?? "").trim(),
      };
    }
    return { name: "", email: part.trim() };
  });
}

function parseContentType(value: string): { type: string; params: Record<string, string> } {
  const [rawType, ...rest] = value.split(";");
  const params: Record<string, string> = {};
  for (const piece of rest) {
    const eq = piece.indexOf("=");
    if (eq === -1) continue;
    const key = piece.slice(0, eq).trim().toLowerCase();
    const raw = piece.slice(eq + 1).trim().replace(/^"|"$/g, "");
    if (key) params[key] = raw;
  }
  return { type: (rawType ?? "").trim().toLowerCase(), params };
}

function decodeBody(body: string, encoding: string): string {
  const mode = encoding.trim().toLowerCase();
  if (mode === "base64") {
    try {
      const binary = atob(body.replace(/\s+/g, ""));
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      return new TextDecoder("utf-8").decode(bytes);
    } catch {
      return "";
    }
  }
  if (mode === "quoted-printable") {
    const soft = body.replace(/=\n/g, "");
    const bytes: number[] = [];
    for (let index = 0; index < soft.length; index += 1) {
      const char = soft[index]!;
      const hex = soft.slice(index + 1, index + 3);
      if (char === "=" && /^[0-9A-Fa-f]{2}$/.test(hex)) {
        bytes.push(Number.parseInt(hex, 16));
        index += 2;
      } else {
        bytes.push(char.charCodeAt(0));
      }
    }
    return new TextDecoder("utf-8").decode(Uint8Array.from(bytes));
  }
  return body;
}

function fileNameOf(headers: Record<string, string[]>): string {
  for (const source of [firstHeader(headers, "content-disposition"), firstHeader(headers, "content-type")]) {
    const match = /(?:filename|name)="?([^";]+)"?/i.exec(source);
    if (match?.[1]) return match[1].trim();
  }
  return "";
}

function parsePart(part: string): MimePart {
  const { headerBlock, body } = splitHeaderBody(part);
  const headers = parseHeaders(headerBlock);
  const type = parseContentType(firstHeader(headers, "content-type")).type || "text/plain";
  return { headers, body, type };
}

function parseReceived(raw: string, index: number): ReceivedHop {
  const fromMatch = /\bfrom\s+([^\s;]+)/i.exec(raw);
  const byMatch = /\bby\s+([^\s;]+)/i.exec(raw);
  const withMatch = /\bwith\s+([^\s;]+)/i.exec(raw);
  const dateMatch = /;\s*([^;]+)$/.exec(raw.trim());
  return {
    index,
    from: fromMatch?.[1] ?? "",
    by: byMatch?.[1] ?? "",
    with: withMatch?.[1] ?? "",
    date: dateMatch?.[1]?.trim() ?? "",
    raw,
  };
}

const METHOD_PATTERN = /\b(spf|dkim|dmarc)\s*=\s*([a-z-]+)/gi;

function parseAuthenticationResults(raw: string): AuthenticationResult[] {
  const out: AuthenticationResult[] = [];
  const reason = /reason\s*=\s*"?([^";]+)"?/i.exec(raw)?.[1]?.trim() ?? "";
  const domain = /(?:header\.[a-z]+|smtp\.mailfrom|header\.d)\s*=\s*([^\s;]+)/i.exec(raw)?.[1]?.trim() ?? "";
  for (const match of raw.matchAll(METHOD_PATTERN)) {
    const method = (match[1] ?? "").toLowerCase();
    if (method !== "spf" && method !== "dkim" && method !== "dmarc") continue;
    out.push({
      method,
      result: (match[2] ?? "").toLowerCase(),
      reason,
      domain,
      raw,
    });
  }
  return out;
}

export function parseEml(input: string): ParsedEmail {
  const source = normalize(input);
  const { headerBlock, body } = splitHeaderBody(source);
  const headers = parseHeaders(headerBlock);
  const date = firstHeader(headers, "date");
  const messageId = firstHeader(headers, "message-id");
  const contentType = parseContentType(firstHeader(headers, "content-type"));

  let text = "";
  let html = "";
  const attachments: MimeAttachment[] = [];

  const addPart = (part: MimePart) => {
    const type = part.type || "text/plain";
    const disposition = firstHeader(part.headers, "content-disposition").toLowerCase();
    const filename = fileNameOf(part.headers);
    const encoding = firstHeader(part.headers, "content-transfer-encoding");
    const decoded = decodeBody(part.body, encoding);
    if (disposition.startsWith("attachment") || (filename && !type.startsWith("text/"))) {
      attachments.push({
        filename: filename || "attachment",
        contentType: type,
        size: new TextEncoder().encode(decoded).length,
      });
      return;
    }
    if (type === "text/html") {
      if (!html) html = decoded;
      return;
    }
    if (type === "text/plain") {
      text = text ? `${text}\n${decoded}` : decoded;
      return;
    }
    attachments.push({
      filename: filename || "attachment",
      contentType: type,
      size: new TextEncoder().encode(decoded).length,
    });
  };

  if (contentType.type.startsWith("multipart/")) {
    const boundary = contentType.params.boundary ?? "";
    if (boundary) {
      for (const segment of body.split(`--${boundary}`)) {
        const trimmed = segment.trim();
        if (!trimmed || trimmed === "--") continue;
        const part = parsePart(trimmed);
        const partType = parseContentType(firstHeader(part.headers, "content-type"));
        if (partType.type.startsWith("multipart/")) continue;
        addPart(part);
      }
    }
  } else if (contentType.type === "text/html") {
    html = decodeBody(body, firstHeader(headers, "content-transfer-encoding"));
  } else {
    text = decodeBody(body, firstHeader(headers, "content-transfer-encoding"));
  }

  const from = parseAddresses(firstHeader(headers, "from"));
  const to = parseAddresses(firstHeader(headers, "to"));
  const cc = parseAddresses(firstHeader(headers, "cc"));
  const subject = firstHeader(headers, "subject");
  const received = (headers.received ?? []).map((raw, index) => parseReceived(raw, index));
  const authentication: AuthenticationInstance[] = [
    ...(headers["authentication-results"] ?? []).map((value) => ({
      source: "Authentication-Results" as const,
      header: "Authentication-Results: " + value,
      results: parseAuthenticationResults(value),
    })),
    ...(headers["arc-authentication-results"] ?? []).map((value) => ({
      source: "ARC-Authentication-Results" as const,
      header: "ARC-Authentication-Results: " + value,
      results: parseAuthenticationResults(value),
    })),
  ];

  return {
    headers,
    from,
    to,
    cc,
    subject,
    date,
    messageId,
    received,
    authenticationResults: authentication.flatMap((instance) => instance.results),
    text,
    html,
    attachments,
    summary: { subject, from, to, date, messageId },
    authentication,
    body: { text, html },
    mimeTree: null,
    errors: [],
  };
}