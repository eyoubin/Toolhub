import {
  DEFAULT_CONTENT_TYPES,
  HTTP_METHODS,
  MAX_BODY_BYTES,
  MAX_HEADERS,
  MAX_URL_LENGTH,
  type AuthInput,
  type HeaderEntry,
  type HttpMethod,
  type NormalizedAuth,
  type NormalizedBody,
  type NormalizedRequest,
  type RequestInput,
  type ValidationError,
  type ValidationErrorKind,
  type ValidationOptions,
  type ValidationResult,
} from "./types";

const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const SCHEME_WITH_SLASHES = /^[A-Za-z][A-Za-z0-9+.-]*:\/\//;
const SCHEME_PREFIX = /^[A-Za-z][A-Za-z0-9+.-]*:/;
const HOST_PORT = /^[A-Za-z0-9.-]+:\d+(?:[/?#]|$)/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const LINE_BREAK = /[\r\n]/;

function fail(
  kind: ValidationErrorKind,
  message: string,
  field?: string,
): ValidationError {
  return field ? { ok: false, kind, message, field } : { ok: false, kind, message };
}

interface ResolvedUrl {
  ok: true;
  url: string;
}

function resolveUrl(raw: string): ResolvedUrl | ValidationError {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return fail("empty-url", "Enter a request URL.", "url");
  }
  if (trimmed.length > MAX_URL_LENGTH) {
    return fail("too-large", "URL must be 2,048 characters or fewer.", "url");
  }
  if (CONTROL_CHARS.test(trimmed)) {
    return fail("invalid-url", "URL must not contain control characters.", "url");
  }

  let candidate = trimmed;
  if (!SCHEME_WITH_SLASHES.test(trimmed)) {
    const looksLikeSchemeOnly = SCHEME_PREFIX.test(trimmed) && !HOST_PORT.test(trimmed);
    if (!looksLikeSchemeOnly) {
      candidate = `https://${trimmed}`;
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return fail(
      "invalid-url",
      "Enter a valid URL, for example https://api.example.com/v1/items.",
      "url",
    );
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return fail("unsupported-scheme", "Only http:// and https:// URLs are supported.", "url");
  }
  if (!parsed.hostname) {
    return fail("invalid-url", "URL must include a hostname.", "url");
  }

  const normalizedUrl = parsed.toString();
  if (normalizedUrl.length > MAX_URL_LENGTH) {
    return fail("too-large", "URL must be 2,048 characters or fewer.", "url");
  }
  return { ok: true, url: normalizedUrl };
}

interface NormalizedHeaders {
  ok: true;
  headers: HeaderEntry[];
}

function normalizeHeaders(rawHeaders: HeaderEntry[]): NormalizedHeaders | ValidationError {
  const rows = Array.isArray(rawHeaders) ? rawHeaders : [];
  const headers: HeaderEntry[] = [];

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const name = typeof row?.name === "string" ? row.name : "";
    const rawValue = typeof row?.value === "string" ? row.value : "";
    if (name.trim() === "" && rawValue.trim() === "") {
      continue;
    }
    if (!HEADER_NAME_PATTERN.test(name)) {
      return fail(
        "invalid-header",
        `Header ${index + 1} has an empty or invalid name.`,
        `headers[${index}].name`,
      );
    }
    if (LINE_BREAK.test(rawValue)) {
      return fail(
        "invalid-header",
        `Header ${index + 1} value must not contain line breaks.`,
        `headers[${index}].value`,
      );
    }
    headers.push({ name, value: rawValue.trim() });
  }

  if (headers.length > MAX_HEADERS) {
    return fail("too-large", "Up to 50 headers are supported.", "headers");
  }
  return { ok: true, headers };
}

interface NormalizedAuthResult {
  ok: true;
  auth: NormalizedAuth;
}

function normalizeAuth(auth: AuthInput | undefined): NormalizedAuthResult | ValidationError {
  if (!auth || auth.type === "none") {
    return { ok: true, auth: { type: "none" } };
  }

  if (auth.type === "basic") {
    const username = typeof auth.username === "string" ? auth.username : "";
    const password = typeof auth.password === "string" ? auth.password : "";
    if (username.trim() === "") {
      return fail("invalid-auth", "Basic auth requires a username.", "auth.username");
    }
    if (LINE_BREAK.test(username)) {
      return fail("invalid-auth", "Username must not contain line breaks.", "auth.username");
    }
    if (LINE_BREAK.test(password)) {
      return fail("invalid-auth", "Password must not contain line breaks.", "auth.password");
    }
    return { ok: true, auth: { type: "basic", username, password } };
  }

  if (auth.type === "bearer") {
    const token = typeof auth.token === "string" ? auth.token : "";
    if (token.trim() === "") {
      return fail("invalid-auth", "Bearer auth requires a token.", "auth.token");
    }
    if (LINE_BREAK.test(token)) {
      return fail("invalid-auth", "Token must not contain line breaks.", "auth.token");
    }
    return { ok: true, auth: { type: "bearer", token } };
  }

  return { ok: true, auth: { type: "none" } };
}

class JsonPositionError extends Error {
  offset: number;

  constructor(offset: number) {
    super("json-position");
    this.offset = offset;
  }
}

interface JsonScanState {
  index: number;
}

function skipJsonWhitespace(source: string, state: JsonScanState): void {
  while (state.index < source.length) {
    const ch = source[state.index];
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      state.index += 1;
    } else {
      break;
    }
  }
}

function scanJsonString(source: string, state: JsonScanState): void {
  state.index += 1;
  while (state.index < source.length) {
    const ch = source[state.index];
    if (ch === "\"") {
      state.index += 1;
      return;
    }
    if (ch === "\\") {
      const escapeIndex = state.index;
      state.index += 1;
      if (state.index >= source.length) {
        throw new JsonPositionError(state.index);
      }
      const escape = source[state.index];
      if (
        escape === "\"" ||
        escape === "\\" ||
        escape === "/" ||
        escape === "b" ||
        escape === "f" ||
        escape === "n" ||
        escape === "r" ||
        escape === "t"
      ) {
        state.index += 1;
      } else if (escape === "u") {
        state.index += 1;
        for (let k = 0; k < 4; k += 1) {
          if (state.index >= source.length || !/[0-9a-fA-F]/.test(source[state.index])) {
            throw new JsonPositionError(state.index);
          }
          state.index += 1;
        }
      } else {
        throw new JsonPositionError(escapeIndex);
      }
      continue;
    }
    if (ch.charCodeAt(0) < 0x20) {
      throw new JsonPositionError(state.index);
    }
    state.index += 1;
  }
  throw new JsonPositionError(state.index);
}

function scanJsonNumber(source: string, state: JsonScanState): void {
  const match = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(
    source.slice(state.index),
  );
  if (!match) {
    throw new JsonPositionError(state.index);
  }
  state.index += match[0].length;
}

function scanJsonValue(source: string, state: JsonScanState): void {
  skipJsonWhitespace(source, state);
  if (state.index >= source.length) {
    throw new JsonPositionError(state.index);
  }
  const ch = source[state.index];
  if (ch === "{") {
    scanJsonObject(source, state);
    return;
  }
  if (ch === "[") {
    scanJsonArray(source, state);
    return;
  }
  if (ch === "\"") {
    scanJsonString(source, state);
    return;
  }
  if (ch === "-" || (ch >= "0" && ch <= "9")) {
    scanJsonNumber(source, state);
    return;
  }
  if (source.startsWith("true", state.index)) {
    state.index += 4;
    return;
  }
  if (source.startsWith("false", state.index)) {
    state.index += 5;
    return;
  }
  if (source.startsWith("null", state.index)) {
    state.index += 4;
    return;
  }
  throw new JsonPositionError(state.index);
}

function scanJsonObject(source: string, state: JsonScanState): void {
  state.index += 1;
  skipJsonWhitespace(source, state);
  if (source[state.index] === "}") {
    state.index += 1;
    return;
  }
  while (true) {
    skipJsonWhitespace(source, state);
    if (source[state.index] !== "\"") {
      throw new JsonPositionError(state.index);
    }
    scanJsonString(source, state);
    skipJsonWhitespace(source, state);
    if (source[state.index] !== ":") {
      throw new JsonPositionError(state.index);
    }
    state.index += 1;
    scanJsonValue(source, state);
    skipJsonWhitespace(source, state);
    const next = source[state.index];
    if (next === ",") {
      state.index += 1;
      skipJsonWhitespace(source, state);
      if (source[state.index] === "}") {
        throw new JsonPositionError(state.index);
      }
      continue;
    }
    if (next === "}") {
      state.index += 1;
      return;
    }
    throw new JsonPositionError(state.index);
  }
}

function scanJsonArray(source: string, state: JsonScanState): void {
  state.index += 1;
  skipJsonWhitespace(source, state);
  if (source[state.index] === "]") {
    state.index += 1;
    return;
  }
  while (true) {
    scanJsonValue(source, state);
    skipJsonWhitespace(source, state);
    const next = source[state.index];
    if (next === ",") {
      state.index += 1;
      skipJsonWhitespace(source, state);
      if (source[state.index] === "]") {
        throw new JsonPositionError(state.index);
      }
      continue;
    }
    if (next === "]") {
      state.index += 1;
      return;
    }
    throw new JsonPositionError(state.index);
  }
}

function findJsonErrorOffset(source: string): number | null {
  const state: JsonScanState = { index: 0 };
  try {
    scanJsonValue(source, state);
    skipJsonWhitespace(source, state);
    if (state.index < source.length) {
      throw new JsonPositionError(state.index);
    }
    return null;
  } catch (caught) {
    if (caught instanceof JsonPositionError) {
      return caught.offset;
    }
    return null;
  }
}

function positionFromOffset(source: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, source.length));
  let line = 1;
  let column = 1;
  for (let i = 0; i < clamped; i += 1) {
    if (source.charCodeAt(i) === 10) {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }
  return { line, column };
}

function deriveJsonError(
  source: string,
  error: unknown,
): { message: string; line: number | null; column: number | null } {
  const rawMessage =
    error instanceof Error && error.message ? error.message : "Invalid JSON.";
  let line: number | null = null;
  let column: number | null = null;

  const lineColumnMatch = /line (\d+) column (\d+)/i.exec(rawMessage);
  if (lineColumnMatch) {
    line = Number.parseInt(lineColumnMatch[1], 10);
    column = Number.parseInt(lineColumnMatch[2], 10);
  }

  if (line === null || column === null) {
    const positionMatch = /at position (\d+)/i.exec(rawMessage);
    let offset: number | null = null;
    if (positionMatch) {
      const parsedOffset = Number.parseInt(positionMatch[1], 10);
      if (Number.isFinite(parsedOffset)) {
        offset = parsedOffset;
      }
    }
    if (offset === null) {
      offset = findJsonErrorOffset(source);
    }
    if (offset !== null) {
      const position = positionFromOffset(source, offset);
      line = position.line;
      column = position.column;
    }
  }

  const cleaned = rawMessage
    .replace(/\s+in JSON at position \d+(?:\s*\(line \d+ column \d+\))?/i, "")
    .replace(/\s+at position \d+(?:\s*\(line \d+ column \d+\))?/i, "")
    .replace(/\s*\(line \d+ column \d+\)/i, "")
    .replace(/\.+$/, "")
    .trim();

  return { message: cleaned || rawMessage.trim(), line, column };
}

function resolveContentType(type: NormalizedBody["type"], headers: HeaderEntry[]): string {
  const provided = headers.find((header) => header.name.toLowerCase() === "content-type");
  return provided ? provided.value : DEFAULT_CONTENT_TYPES[type];
}

interface NormalizedBodyResult {
  ok: true;
  body?: NormalizedBody;
}

function normalizeBody(
  body: RequestInput["body"],
  headers: HeaderEntry[],
  maxBytes: number,
): NormalizedBodyResult | ValidationError {
  if (!body || body.type === "none") {
    return { ok: true };
  }
  const type = body.type;
  if (type !== "json" && type !== "text" && type !== "form") {
    return { ok: true };
  }
  const content = typeof body.content === "string" ? body.content : "";
  const size = new TextEncoder().encode(content).length;
  if (size > maxBytes) {
    return fail(
      "too-large",
      `Body is too large: ${size} bytes exceeds the limit of ${maxBytes} bytes.`,
      "body",
    );
  }

  if (type === "json") {
    try {
      JSON.parse(content);
    } catch (caught) {
      const location = deriveJsonError(content, caught);
      const position =
        location.line !== null && location.column !== null
          ? ` (line ${location.line}, column ${location.column})`
          : "";
      return fail(
        "invalid-json",
        `Invalid JSON body: ${location.message}${position}.`,
        "body.content",
      );
    }
  }

  const contentType = resolveContentType(type, headers);
  return { ok: true, body: { type, content, contentType } };
}

function normalizeMethod(method: string): HttpMethod {
  const upper = typeof method === "string" ? method.trim().toUpperCase() : "";
  return (HTTP_METHODS as readonly string[]).includes(upper)
    ? (upper as HttpMethod)
    : "GET";
}

export function validateRequest(
  input: RequestInput,
  options: ValidationOptions = {},
): ValidationResult {
  const urlResult = resolveUrl(typeof input?.url === "string" ? input.url : "");
  if (!urlResult.ok) {
    return urlResult;
  }

  const headersResult = normalizeHeaders(input?.headers ?? []);
  if (!headersResult.ok) {
    return headersResult;
  }

  const authResult = normalizeAuth(input?.auth);
  if (!authResult.ok) {
    return authResult;
  }

  const maxBytes =
    typeof options.maxBytes === "number" &&
    Number.isFinite(options.maxBytes) &&
    options.maxBytes >= 0
      ? options.maxBytes
      : MAX_BODY_BYTES;

  const bodyResult = normalizeBody(input?.body, headersResult.headers, maxBytes);
  if (!bodyResult.ok) {
    return bodyResult;
  }

  const normalized: NormalizedRequest = {
    url: urlResult.url,
    method: normalizeMethod(input?.method),
    headers: headersResult.headers,
    body: bodyResult.body,
    auth: authResult.auth,
    followRedirects: Boolean(input?.followRedirects),
  };

  return { ok: true, normalized, warnings: [] };
}