import {
  MAX_INPUT_BYTES,
  inputByteLength,
  type DsnOutcome,
  type DsnRecipient,
  type DsnReport,
  type DsnReportCounts,
  type DsnReportResult,
  type ParseDsnOptions,
} from "./types";
import { classifyStatus, normalizeAction } from "./classify";

const INCONCLUSIVE_MESSAGE =
  "No delivery-status fields or bounce status codes were recognized, so no verdict was produced.";

const EMAIL_RE = /[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
const ENHANCED_CODE_EXTRACT_RE = /\b([245])\.(\d{1,3})\.(\d{1,3})\b/;
const ENHANCED_CODE_SCAN_RE = /\b([245])\.(\d{1,3})\.(\d{1,3})\b/g;

const RECIPIENT_FIELD_KEYS = new Set([
  "final-recipient",
  "original-recipient",
  "action",
  "status",
  "diagnostic-code",
  "remote-mta",
  "last-attempt-date",
  "will-retry-until",
]);

const MESSAGE_FIELD_KEYS = new Set(["reporting-mta", "arrival-date", "dsn-gateway"]);

const HEURISTIC_FIELD_RE =
  /^(Final-Recipient|Original-Recipient|Action|Status|Diagnostic-Code|Remote-MTA|Reporting-MTA|Arrival-Date|Last-Attempt-Date|Will-Retry-Until|DSN-Gateway)\s*:\s*(.*)$/i;

const ADDRESS_HEADER_RE = /^\s*(from|return-path|reply-to|sender|message-id)\s*:/i;

interface RawRecipient {
  fields: Map<string, string>;
  textHint: string;
  statusOverride: string | null;
}

function dedupe(values: string[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    if (!out.includes(value)) {
      out.push(value);
    }
  }
  return out;
}

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function unfoldLines(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    if (/^[ \t]/.test(line) && out.length > 0) {
      out[out.length - 1] = out[out.length - 1] + " " + line.trim();
    } else {
      out.push(line);
    }
  }
  return out;
}

function parseFieldLines(lines: string[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of unfoldLines(lines)) {
    if (line.trim().length === 0) {
      continue;
    }
    const colon = line.indexOf(":");
    if (colon <= 0) {
      continue;
    }
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key.length > 0 && !map.has(key)) {
      map.set(key, value);
    }
  }
  return map;
}

function extractBoundary(contentType: string): string | null {
  const match = /boundary\s*=\s*(?:"([^"]+)"|([^\s;]+))/i.exec(contentType);
  if (!match) {
    return null;
  }
  const boundary = (match[1] ?? match[2] ?? "").trim();
  return boundary.length > 0 ? boundary : null;
}

function splitMultipart(body: string, boundary: string): string[] {
  const parts: string[][] = [];
  let current: string[] | null = null;
  const delimiter = "--" + boundary;
  const closing = delimiter + "--";
  for (const line of body.split("\n")) {
    const trimmed = line.replace(/[ \t]+$/, "");
    if (trimmed === delimiter) {
      current = [];
      parts.push(current);
      continue;
    }
    if (trimmed === closing) {
      current = null;
      break;
    }
    if (current !== null) {
      current.push(line);
    }
  }
  return parts.map((lines) => lines.join("\n"));
}

function splitPart(raw: string): { headers: Map<string, string>; body: string } {
  const lines = raw.split("\n");
  let blankIdx = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim() === "") {
      blankIdx = i;
      break;
    }
  }
  if (blankIdx === -1) {
    return { headers: new Map<string, string>(), body: raw };
  }
  return {
    headers: parseFieldLines(lines.slice(0, blankIdx)),
    body: lines.slice(blankIdx + 1).join("\n"),
  };
}

function decodeQuotedPrintable(text: string): string {
  const bytes: number[] = [];
  const encoder = new TextEncoder();
  let i = 0;
  while (i < text.length) {
    const ch = text.charAt(i);
    if (ch === "=" && i + 1 < text.length) {
      if (text.charAt(i + 1) === "\n") {
        i += 2;
        continue;
      }
      const hex = text.slice(i + 1, i + 3);
      if (/^[0-9A-Fa-f]{2}$/.test(hex)) {
        bytes.push(parseInt(hex, 16));
        i += 3;
        continue;
      }
    }
    const code = text.charCodeAt(i);
    if (code <= 0x7f) {
      bytes.push(code);
    } else {
      const encoded = encoder.encode(ch);
      for (let k = 0; k < encoded.length; k += 1) {
        bytes.push(encoded[k]);
      }
    }
    i += 1;
  }
  try {
    return new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes));
  } catch {
    return text;
  }
}

function decodeBase64(text: string): string | null {
  const cleaned = text.replace(/\s+/g, "");
  if (cleaned.length === 0) {
    return "";
  }
  if (cleaned.length % 4 === 1) {
    return null;
  }
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned.charAt(i);
    if (ch === "=") {
      break;
    }
    const value = alphabet.indexOf(ch);
    if (value < 0) {
      return null;
    }
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  try {
    return new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes));
  } catch {
    return null;
  }
}

function decodePartBody(headers: Map<string, string>, body: string): string {
  const encoding = (headers.get("content-transfer-encoding") ?? "").trim().toLowerCase();
  if (encoding === "quoted-printable") {
    return decodeQuotedPrintable(body);
  }
  if (encoding === "base64") {
    const partType = (headers.get("content-type") ?? "").trim().toLowerCase();
    if (/^(text\/plain|message\/delivery-status|text\/rfc822-headers)\b/.test(partType)) {
      const decoded = decodeBase64(body);
      if (decoded !== null) {
        return decoded;
      }
    }
  }
  return body;
}

function extractEnhancedCode(text: string | null | undefined): string | null {
  if (!text) {
    return null;
  }
  ENHANCED_CODE_EXTRACT_RE.lastIndex = 0;
  const match = ENHANCED_CODE_EXTRACT_RE.exec(text);
  return match ? match[0] : null;
}

function normalizeRecipientValue(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  let value = raw.trim();
  if (value.length === 0) {
    return null;
  }
  for (let pass = 0; pass < 2; pass += 1) {
    value = value.replace(/^rfc822\s*;\s*/i, "");
    value = value.replace(/^mailto\s*:\s*/i, "");
    value = value.trim();
    while (value.length >= 2 && value.startsWith("<") && value.endsWith(">")) {
      value = value.slice(1, -1).trim();
    }
  }
  return value.length > 0 ? value : null;
}

function splitBlankBlocks(text: string): string[][] {
  const blocks: string[][] = [];
  let current: string[] = [];
  for (const line of text.split("\n")) {
    if (line.trim() === "") {
      if (current.length > 0) {
        blocks.push(current);
        current = [];
      }
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) {
    blocks.push(current);
  }
  return blocks;
}

function parseDeliveryStatus(
  text: string,
  warnings: string[]
): { message: Map<string, string>; recipients: RawRecipient[] } {
  const message = new Map<string, string>();
  const recipients: RawRecipient[] = [];
  for (const block of splitBlankBlocks(text)) {
    const fields = parseFieldLines(block);
    if (fields.size === 0) {
      continue;
    }
    const keys = Array.from(fields.keys());
    const hasRecipientKey = keys.some((key) => RECIPIENT_FIELD_KEYS.has(key));
    const hasMessageKey = keys.some((key) => MESSAGE_FIELD_KEYS.has(key));
    if (hasMessageKey) {
      for (const key of MESSAGE_FIELD_KEYS) {
        const value = fields.get(key);
        if (value !== undefined && !message.has(key)) {
          message.set(key, value);
        }
      }
    }
    if (hasRecipientKey) {
      recipients.push({
        fields,
        textHint: Array.from(fields.values()).join(" "),
        statusOverride: null,
      });
    } else if (!hasMessageKey) {
      warnings.push("An unrecognized block in the delivery-status part was ignored.");
    }
  }
  return { message, recipients };
}

function scanFieldBlocks(text: string): {
  message: Map<string, string>;
  recipients: RawRecipient[];
} {
  const message = new Map<string, string>();
  const recipients: RawRecipient[] = [];
  let current: RawRecipient | null = null;
  let lastTarget: { map: Map<string, string>; key: string } | null = null;

  for (const rawLine of text.split("\n")) {
    const stripped = rawLine.replace(/^[\s>]+/, "");
    if (stripped.trim().length === 0) {
      current = null;
      lastTarget = null;
      continue;
    }
    const fieldMatch = HEURISTIC_FIELD_RE.exec(stripped);
    if (fieldMatch) {
      const key = fieldMatch[1].toLowerCase();
      const value = fieldMatch[2].trim();
      if (MESSAGE_FIELD_KEYS.has(key)) {
        if (!message.has(key)) {
          message.set(key, value);
        }
        lastTarget = { map: message, key };
        continue;
      }
      if (key === "final-recipient") {
        if (current === null || current.fields.has("final-recipient")) {
          current = { fields: new Map<string, string>(), textHint: "", statusOverride: null };
          recipients.push(current);
        }
        current.fields.set(key, value);
        lastTarget = { map: current.fields, key };
        continue;
      }
      if (key === "original-recipient") {
        const hasProgress =
          current !== null &&
          (current.fields.has("action") ||
            current.fields.has("status") ||
            current.fields.has("diagnostic-code"));
        if (current === null || current.fields.has("original-recipient") || hasProgress) {
          current = { fields: new Map<string, string>(), textHint: "", statusOverride: null };
          recipients.push(current);
        }
        current.fields.set(key, value);
        lastTarget = { map: current.fields, key };
        continue;
      }
      if (current === null) {
        current = { fields: new Map<string, string>(), textHint: "", statusOverride: null };
        recipients.push(current);
      }
      current.fields.set(key, value);
      lastTarget = { map: current.fields, key };
      continue;
    }
    const quoteStripped = rawLine.replace(/^>+/, "");
    const isContinuation =
      /^[ \t]/.test(rawLine) || (/^>/.test(rawLine) && /^[ \t]/.test(quoteStripped));
    if (isContinuation && lastTarget !== null) {
      const previous = lastTarget.map.get(lastTarget.key) ?? "";
      lastTarget.map.set(lastTarget.key, collapseWhitespace(previous + " " + stripped));
      continue;
    }
    lastTarget = null;
  }

  for (const recipient of recipients) {
    recipient.textHint = Array.from(recipient.fields.values()).join(" ");
  }
  return { message, recipients };
}

function extractEmails(line: string): string[] {
  const emails: string[] = [];
  EMAIL_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = EMAIL_RE.exec(line)) !== null) {
    const email = match[0].replace(/[.,;:]+$/, "");
    const at = email.indexOf("@");
    if (at <= 0) {
      continue;
    }
    const local = email.slice(0, at).toLowerCase();
    if (local === "mailer-daemon" || local === "mail-daemon") {
      continue;
    }
    if (!emails.includes(email)) {
      emails.push(email);
    }
  }
  return emails;
}

function findNearbyEmail(lines: string[], index: number): string | null {
  for (let offset = 1; offset <= 6; offset += 1) {
    const before = index - offset;
    if (before >= 0 && !ADDRESS_HEADER_RE.test(lines[before])) {
      const emails = extractEmails(lines[before]);
      if (emails.length > 0) {
        return emails[0];
      }
    }
    if (offset <= 2) {
      const after = index + offset;
      if (after < lines.length && !ADDRESS_HEADER_RE.test(lines[after])) {
        const emails = extractEmails(lines[after]);
        if (emails.length > 0) {
          return emails[0];
        }
      }
    }
  }
  return null;
}

function scanProse(text: string): RawRecipient[] {
  const lines = text.split("\n");
  const out: RawRecipient[] = [];
  const seenEmails = new Set<string>();
  const seenUnknownCodes = new Set<string>();

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const codes: string[] = [];
    ENHANCED_CODE_SCAN_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = ENHANCED_CODE_SCAN_RE.exec(line)) !== null) {
      const code = match[0];
      if (!codes.includes(code)) {
        codes.push(code);
      }
    }
    if (codes.length === 0) {
      continue;
    }
    const lineEmails = extractEmails(line);
    let email: string | null = lineEmails.length > 0 ? lineEmails[0] : null;
    if (email === null) {
      email = findNearbyEmail(lines, i);
    }
    if (email !== null) {
      if (!seenEmails.has(email)) {
        seenEmails.add(email);
        out.push({
          fields: new Map<string, string>([['final-recipient', email]]),
          textHint: line,
          statusOverride: codes[0],
        });
      }
    } else {
      for (const code of codes) {
        if (seenUnknownCodes.has(code)) {
          continue;
        }
        seenUnknownCodes.add(code);
        out.push({
          fields: new Map<string, string>(),
          textHint: line,
          statusOverride: code,
        });
      }
    }
  }
  return out;
}

function buildRecipient(
  raw: RawRecipient,
  wholeTextFallback: string | null,
  warnings: string[]
): DsnRecipient {
  const fields = raw.fields;
  const finalValue = normalizeRecipientValue(fields.get("final-recipient"));
  const originalValue = normalizeRecipientValue(fields.get("original-recipient"));
  const recipient = finalValue ?? originalValue ?? "unknown";
  if (recipient === "unknown") {
    warnings.push("Recipient address is unknown; recorded as unknown.");
  }

  const statusFieldPresent = fields.has("status");
  let status: string | null = null;
  if (raw.statusOverride !== null) {
    status = raw.statusOverride;
  }
  if (status === null && statusFieldPresent) {
    const fromField = extractEnhancedCode(fields.get("status"));
    if (fromField !== null) {
      status = fromField;
    } else {
      warnings.push(
        "Status field for " + recipient + " is not a valid enhanced status code."
      );
    }
  }

  const diagnosticRaw = fields.has("diagnostic-code")
    ? collapseWhitespace(fields.get("diagnostic-code") ?? "")
    : "";
  const diagnosticCode = diagnosticRaw.length > 0 ? diagnosticRaw : null;

  if (status === null && diagnosticCode !== null) {
    const fromDiagnostic = extractEnhancedCode(diagnosticCode);
    if (fromDiagnostic !== null) {
      status = fromDiagnostic;
      warnings.push("Status for " + recipient + " was recovered from the diagnostic text.");
    }
  }
  if (
    status === null &&
    raw.statusOverride === null &&
    raw.textHint.length > 0
  ) {
    const fromBlock = extractEnhancedCode(raw.textHint);
    if (fromBlock !== null) {
      status = fromBlock;
      warnings.push("Status for " + recipient + " was recovered from the message body.");
    }
  }
  if (status === null && raw.statusOverride === null && wholeTextFallback !== null) {
    const fromBody = extractEnhancedCode(wholeTextFallback);
    if (fromBody !== null) {
      status = fromBody;
      warnings.push("Status for " + recipient + " was recovered from the message body.");
    }
  }
  if (status === null && raw.statusOverride === null && !statusFieldPresent) {
    warnings.push("Missing Status for recipient " + recipient + "; severity is unknown.");
  }

  const actionRaw = fields.has("action") ? fields.get("action") ?? null : null;
  const { action, rawAction } = normalizeAction(actionRaw);
  const classification = classifyStatus(status);

  if (action === "failed" && classification.severity === "success") {
    warnings.push(
      "Action/status mismatch for " +
        recipient +
        ": action is failed but status " +
        String(status) +
        " indicates success."
    );
  } else if (action === "delivered" && classification.severity === "permanent") {
    warnings.push(
      "Action/status mismatch for " +
        recipient +
        ": action is delivered but status " +
        String(status) +
        " is a permanent failure."
    );
  } else if (action === "delayed" && classification.severity === "permanent") {
    warnings.push(
      "Action/status mismatch for " +
        recipient +
        ": action is delayed but status " +
        String(status) +
        " is a permanent failure."
    );
  }

  const remoteMtaValue = fields.get("remote-mta");
  const remoteMta =
    remoteMtaValue !== undefined ? collapseWhitespace(remoteMtaValue) || null : null;
  const lastAttemptValue = fields.get("last-attempt-date");
  const lastAttemptDate =
    lastAttemptValue !== undefined
      ? collapseWhitespace(lastAttemptValue) || null
      : null;
  const willRetryValue = fields.get("will-retry-until");
  const willRetryUntil =
    willRetryValue !== undefined ? collapseWhitespace(willRetryValue) || null : null;

  return {
    recipient,
    originalRecipient: originalValue,
    action,
    rawAction,
    status,
    severity: classification.severity,
    category: classification.category,
    suggestedFix: classification.suggestedFix,
    diagnosticCode,
    remoteMta,
    lastAttemptDate,
    willRetryUntil,
  };
}

export function parseDsn(input: string, options?: ParseDsnOptions): DsnReportResult {
  const maxBytes =
    options !== undefined && typeof options.maxBytes === "number"
      ? options.maxBytes
      : MAX_INPUT_BYTES;

  if (input.trim().length === 0) {
    return { state: "empty-input" };
  }

  const byteLength = inputByteLength(input);
  if (byteLength > maxBytes) {
    return { state: "too-large", byteLength, maxBytes };
  }

  const normalized = input.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const warnings: string[] = [];
  const lines = normalized.split("\n");

  let blankIdx = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim() === "") {
      blankIdx = i;
      break;
    }
  }
  const headerLines = blankIdx === -1 ? [] : lines.slice(0, blankIdx);
  const bodyLines = blankIdx === -1 ? lines : lines.slice(blankIdx + 1);
  const headers = parseFieldLines(headerLines);
  const body = bodyLines.join("\n");
  const contentType = (headers.get("content-type") ?? "").trim();

  const dsParts: string[] = [];
  const textParts: string[] = [];

  if (/^multipart\//i.test(contentType)) {
    const boundary = extractBoundary(contentType);
    if (boundary !== null) {
      for (const partText of splitMultipart(body, boundary)) {
        const part = splitPart(partText);
        const partType = (part.headers.get("content-type") ?? "").trim().toLowerCase();
        const decodedBody = decodePartBody(part.headers, part.body);
        if (/^message\/delivery-status\b/.test(partType)) {
          dsParts.push(decodedBody);
        } else if (/^text\/plain\b/.test(partType) || /^text\/rfc822-headers\b/.test(partType)) {
          textParts.push(decodedBody);
        }
      }
    }
  } else if (/^message\/delivery-status\b/i.test(contentType)) {
    const encoding = (headers.get("content-transfer-encoding") ?? "").trim().toLowerCase();
    let decodedBody = body;
    if (encoding === "quoted-printable") {
      decodedBody = decodeQuotedPrintable(decodedBody);
    } else if (encoding === "base64") {
      const decoded = decodeBase64(decodedBody);
      if (decoded !== null) {
        decodedBody = decoded;
      }
    }
    dsParts.push(decodedBody);
  }

  let reportingMta: string | null = null;
  let arrivalDate: string | null = null;
  const rawRecipients: RawRecipient[] = [];
  let usedHeuristicFallback = false;

  if (dsParts.length > 0) {
    if (dsParts.length > 1) {
      warnings.push("Multiple delivery-status parts were found; recipients were merged.");
    }
    for (const dsText of dsParts) {
      const parsed = parseDeliveryStatus(dsText, warnings);
      const mtaValue = parsed.message.get("reporting-mta");
      if (reportingMta === null && mtaValue !== undefined) {
        reportingMta = collapseWhitespace(mtaValue) || null;
      }
      const arrivalValue = parsed.message.get("arrival-date");
      if (arrivalDate === null && arrivalValue !== undefined) {
        arrivalDate = collapseWhitespace(arrivalValue) || null;
      }
      for (const recipient of parsed.recipients) {
        rawRecipients.push(recipient);
      }
    }
  }

  if (rawRecipients.length === 0) {
    const heuristic = scanFieldBlocks(normalized);
    const heuristicMta = heuristic.message.get("reporting-mta");
    if (reportingMta === null && heuristicMta !== undefined) {
      reportingMta = collapseWhitespace(heuristicMta) || null;
    }
    const heuristicArrival = heuristic.message.get("arrival-date");
    if (arrivalDate === null && heuristicArrival !== undefined) {
      arrivalDate = collapseWhitespace(heuristicArrival) || null;
    }
    if (heuristic.recipients.length > 0) {
      usedHeuristicFallback = true;
      for (const recipient of heuristic.recipients) {
        rawRecipients.push(recipient);
      }
    } else {
      const proseRecipients = scanProse(normalized);
      if (proseRecipients.length > 0) {
        usedHeuristicFallback = true;
        for (const recipient of proseRecipients) {
          rawRecipients.push(recipient);
        }
      }
    }
    if (usedHeuristicFallback) {
      warnings.push(
        "The message had no machine-readable delivery-status part; fields were recovered heuristically."
      );
    }
  }

  if (rawRecipients.length === 0) {
    return {
      state: "inconclusive",
      message: INCONCLUSIVE_MESSAGE,
      warnings: dedupe(warnings),
    };
  }

  if (reportingMta === null) {
    warnings.push("Reporting-MTA was missing; the reporting server is unknown.");
  }

  const searchText = textParts.length > 0 ? textParts.join("\n") : normalized;
  const recipients: DsnRecipient[] = [];
  for (const raw of rawRecipients) {
    const wholeTextFallback = rawRecipients.length === 1 ? searchText : null;
    recipients.push(buildRecipient(raw, wholeTextFallback, warnings));
  }

  const counts: DsnReportCounts = {
    total: recipients.length,
    failed: 0,
    delayed: 0,
    delivered: 0,
    other: 0,
  };
  for (const recipient of recipients) {
    if (recipient.severity === "permanent" || recipient.action === "failed") {
      counts.failed += 1;
    } else if (recipient.severity === "transient" || recipient.action === "delayed") {
      counts.delayed += 1;
    } else if (recipient.severity === "success" || recipient.action === "delivered") {
      counts.delivered += 1;
    } else {
      counts.other += 1;
    }
  }

  let overallOutcome: DsnOutcome;
  if (counts.failed > 0) {
    overallOutcome = "failed";
  } else if (counts.delayed > 0) {
    overallOutcome = "delayed";
  } else if (counts.delivered > 0 && counts.other === 0) {
    overallOutcome = "delivered";
  } else {
    overallOutcome = "unknown";
  }

  const report: DsnReport = {
    reportingMta,
    arrivalDate,
    recipients,
    counts,
    overallOutcome,
    usedHeuristicFallback,
    warnings: dedupe(warnings),
  };
  return { state: "parsed", report };
}
