import {
  type HeaderEntry,
  type NormalizedRequest,
  type RequestInput,
  type Snippet,
  type SnippetsResult,
  type ValidationOptions,
} from "./types";
import { validateRequest } from "./validate";

const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

export function jsonString(value: string): string {
  return JSON.stringify(value);
}

export function base64Encode(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let result = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const hasSecond = index + 1 < bytes.length;
    const hasThird = index + 2 < bytes.length;
    const second = hasSecond ? bytes[index + 1] : 0;
    const third = hasThird ? bytes[index + 2] : 0;
    const triplet = (first << 16) | (second << 8) | third;
    result += BASE64_ALPHABET[(triplet >> 18) & 63];
    result += BASE64_ALPHABET[(triplet >> 12) & 63];
    result += hasSecond ? BASE64_ALPHABET[(triplet >> 6) & 63] : "=";
    result += hasThird ? BASE64_ALPHABET[triplet & 63] : "=";
  }
  return result;
}

function buildHeaders(normalized: NormalizedRequest, includeBasicAuthHeader: boolean): HeaderEntry[] {
  const headers: HeaderEntry[] = normalized.headers.map((header) => ({
    name: header.name,
    value: header.value,
  }));
  const auth = normalized.auth;
  if (auth.type === "bearer") {
    headers.push({ name: "Authorization", value: `Bearer ${auth.token}` });
  } else if (auth.type === "basic" && includeBasicAuthHeader) {
    headers.push({
      name: "Authorization",
      value: `Basic ${base64Encode(`${auth.username}:${auth.password}`)}`,
    });
  }
  if (normalized.body) {
    const hasContentType = headers.some(
      (header) => header.name.toLowerCase() === "content-type",
    );
    if (!hasContentType) {
      headers.push({ name: "Content-Type", value: normalized.body.contentType });
    }
  }
  return headers;
}

export function buildCurlSnippet(normalized: NormalizedRequest): string {
  const args: string[] = ["curl"];
  if (normalized.followRedirects) {
    args.push("-L");
  }
  if (normalized.method !== "GET") {
    args.push("-X", normalized.method);
  }
  args.push(shellQuote(normalized.url));

  const optionLines: string[] = [];
  const headers = buildHeaders(normalized, false);
  for (const header of headers) {
    optionLines.push(`-H ${shellQuote(`${header.name}: ${header.value}`)}`);
  }
  if (normalized.auth.type === "basic") {
    optionLines.push(
      `-u ${shellQuote(`${normalized.auth.username}:${normalized.auth.password}`)}`,
    );
  }
  if (normalized.body) {
    optionLines.push(`--data-raw ${shellQuote(normalized.body.content)}`);
  }

  if (optionLines.length === 0) {
    return args.join(" ");
  }
  return `${args.join(" ")} \\\n  ${optionLines.join(" \\\n  ")}`;
}

export function buildFetchSnippet(normalized: NormalizedRequest): string {
  const headers = buildHeaders(normalized, true);
  const lines: string[] = [];
  lines.push(`const response = await fetch(${jsonString(normalized.url)}, {`);
  lines.push(`  method: ${jsonString(normalized.method)},`);
  if (headers.length > 0) {
    lines.push("  headers: {");
    for (const header of headers) {
      lines.push(`    ${jsonString(header.name)}: ${jsonString(header.value)},`);
    }
    lines.push("  },");
  }
  if (normalized.body) {
    lines.push(`  body: ${jsonString(normalized.body.content)},`);
  }
  lines.push("});");
  lines.push("const data = await response.text();");
  return lines.join("\n");
}

export function buildPythonSnippet(normalized: NormalizedRequest): string {
  const headers = buildHeaders(normalized, false);
  const lines: string[] = [];
  lines.push("import requests");
  lines.push("");
  lines.push("response = requests.request(");
  lines.push(`    ${jsonString(normalized.method)},`);
  lines.push(`    ${jsonString(normalized.url)},`);
  if (headers.length > 0) {
    lines.push("    headers={");
    for (const header of headers) {
      lines.push(`        ${jsonString(header.name)}: ${jsonString(header.value)},`);
    }
    lines.push("    },");
  }
  if (normalized.auth.type === "basic") {
    lines.push(
      `    auth=(${jsonString(normalized.auth.username)}, ${jsonString(normalized.auth.password)}),`,
    );
  }
  if (normalized.body) {
    lines.push(`    data=${jsonString(normalized.body.content)},`);
  }
  if (!normalized.followRedirects) {
    lines.push("    allow_redirects=False,");
  }
  lines.push(")");
  lines.push("print(response.status_code)");
  lines.push("print(response.text)");
  return lines.join("\n");
}

export function buildHttpieSnippet(normalized: NormalizedRequest): string {
  const parts: string[] = ["http"];
  if (normalized.followRedirects) {
    parts.push("--follow");
  }
  parts.push(normalized.method);
  parts.push(shellQuote(normalized.url));

  if (normalized.auth.type === "basic") {
    parts.push(
      `--auth ${shellQuote(`${normalized.auth.username}:${normalized.auth.password}`)}`,
    );
  }
  const headers = buildHeaders(normalized, false);
  for (const header of headers) {
    parts.push(shellQuote(`${header.name}: ${header.value}`));
  }
  if (normalized.body) {
    parts.push("<<<", shellQuote(normalized.body.content));
  }
  return parts.join(" ");
}

export function buildSnippets(
  input: RequestInput,
  options: ValidationOptions = {},
): SnippetsResult {
  const validation = validateRequest(input, options);
  if (!validation.ok) {
    return validation;
  }
  const { normalized, warnings } = validation;
  const snippets: Snippet[] = [
    {
      id: "curl",
      label: "cURL",
      language: "shell",
      code: buildCurlSnippet(normalized),
    },
    {
      id: "fetch",
      label: "JavaScript fetch",
      language: "javascript",
      code: buildFetchSnippet(normalized),
    },
    {
      id: "python",
      label: "Python requests",
      language: "python",
      code: buildPythonSnippet(normalized),
    },
    {
      id: "httpie",
      label: "HTTPie",
      language: "http",
      code: buildHttpieSnippet(normalized),
    },
  ];
  return { ok: true, snippets, warnings };
}