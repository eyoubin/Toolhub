const JSON_MEDIA_TYPE = /^application\/(?:json|[a-z0-9!#$&^_.+-]+\+json)$/i;

export const TOOL_API_MAX_BODY_BYTES = 1024 * 1024;

export interface ToolApiGuardOptions {
  maxBodyBytes: number;
  windowMs: number;
  requestsPerClient: number;
  requestsGlobally: number;
  concurrentPerClient: number;
  concurrentGlobally: number;
  maxTrackedClients: number;
  now: () => number;
  requestId: () => string;
}

const DEFAULT_OPTIONS: ToolApiGuardOptions = {
  // Keeps the dispatch boundary bounded while preserving the translator's
  // documented 200k-character payload (including four-byte UTF-8 text).
  maxBodyBytes: TOOL_API_MAX_BODY_BYTES,
  windowMs: 60_000,
  requestsPerClient: 60,
  requestsGlobally: 300,
  concurrentPerClient: 4,
  concurrentGlobally: 12,
  maxTrackedClients: 2_048,
  now: Date.now,
  requestId: () => crypto.randomUUID(),
};

interface RateEntry {
  count: number;
  windowStartedAt: number;
  lastSeenAt: number;
}

interface GateDecision {
  ok: boolean;
  status?: number;
  message?: string;
  retryAfterSeconds?: number;
  release?: () => void;
}

export type ToolApiHandler = (request: Request) => Promise<Response>;

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  extraHeaders?: HeadersInit,
): Response {
  return Response.json(body, { status, headers: extraHeaders });
}

function clientKey(request: Request): string {
  // These headers must be overwritten by the deployment's trusted proxy. They
  // are only a useful best-effort identity locally; clients can spoof them on
  // a directly exposed origin, another reason edge enforcement is required.
  const forwarded = request.headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim();
  const candidate = request.headers.get("x-real-ip")?.trim() || forwarded || "unknown-client";
  return candidate.slice(0, 128);
}

function isJsonRequest(request: Request): boolean {
  const contentType = request.headers.get("content-type");
  if (!contentType) return false;
  const mediaType = contentType.split(";", 1)[0]?.trim() ?? "";
  return JSON_MEDIA_TYPE.test(mediaType);
}

function declaredBodyTooLarge(
  request: Request,
  maxBodyBytes: number,
): "ok" | "invalid" | "too-large" {
  const raw = request.headers.get("content-length");
  if (raw === null) return "ok";
  const normalized = raw.trim();
  if (!/^\d+$/.test(normalized)) return "invalid";
  try {
    return BigInt(normalized) > BigInt(maxBodyBytes) ? "too-large" : "ok";
  } catch {
    return "invalid";
  }
}

async function readBoundedBody(
  request: Request,
  maxBodyBytes: number,
): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBodyBytes) {
        await reader.cancel("request body too large");
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function cloneRequestWithBody(
  request: Request,
  body: Uint8Array,
  requestId: string,
): Request {
  const headers = new Headers(request.headers);
  // Never trust a caller-supplied correlation ID as our own identifier.
  headers.set("x-request-id", requestId);
  // Copy into a plain ArrayBuffer because TypeScript's generic Uint8Array may
  // otherwise be backed by SharedArrayBuffer, which BodyInit does not accept.
  const bodyBuffer = body.buffer.slice(
    body.byteOffset,
    body.byteOffset + body.byteLength,
  ) as ArrayBuffer;
  return new Request(request.url, {
    method: request.method,
    headers,
    body: body.byteLength > 0 ? bodyBuffer : undefined,
    signal: request.signal,
  });
}

function withResponseHeaders(response: Response, requestId: string): Response {
  const headers = new Headers(response.headers);
  headers.set("cache-control", "no-store, max-age=0");
  headers.set("pragma", "no-cache");
  headers.set("x-robots-tag", "noindex, nofollow, noarchive");
  headers.set("x-request-id", requestId);
  headers.set("x-content-type-options", "nosniff");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Creates a process-local guard for the public tool dispatcher.
 *
 * This deliberately bounds memory, request rate, and concurrent work for a
 * single local/public-beta process. It is not a deployment-wide security
 * boundary: multi-instance and edge deployments MUST enforce rate/body limits
 * at a trusted reverse proxy or distributed limiter as well.
 */
export function createToolApiGuard(
  overrides: Partial<ToolApiGuardOptions> = {},
): (request: Request, handler: ToolApiHandler) => Promise<Response> {
  const options = { ...DEFAULT_OPTIONS, ...overrides };
  const clients = new Map<string, RateEntry>();
  const activeByClient = new Map<string, number>();
  let globalRate: RateEntry = {
    count: 0,
    windowStartedAt: options.now(),
    lastSeenAt: options.now(),
  };
  let activeGlobally = 0;

  function evictExpiredAndBounded(now: number): void {
    for (const [key, entry] of clients) {
      if (now - entry.windowStartedAt >= options.windowMs) clients.delete(key);
    }
    while (clients.size >= options.maxTrackedClients) {
      let oldestKey: string | undefined;
      let oldestSeen = Number.POSITIVE_INFINITY;
      for (const [key, entry] of clients) {
        if (entry.lastSeenAt < oldestSeen) {
          oldestKey = key;
          oldestSeen = entry.lastSeenAt;
        }
      }
      if (oldestKey === undefined) break;
      clients.delete(oldestKey);
    }
  }

  function retryAfter(entry: RateEntry, now: number): number {
    return Math.max(
      1,
      Math.ceil((entry.windowStartedAt + options.windowMs - now) / 1000),
    );
  }

  function acquire(request: Request): GateDecision {
    const now = options.now();
    const key = clientKey(request);

    if (now - globalRate.windowStartedAt >= options.windowMs) {
      globalRate = { count: 0, windowStartedAt: now, lastSeenAt: now };
    }
    if (globalRate.count >= options.requestsGlobally) {
      return {
        ok: false,
        status: 429,
        message: "The API is receiving too many requests. Try again shortly.",
        retryAfterSeconds: retryAfter(globalRate, now),
      };
    }

    let client = clients.get(key);
    if (!client || now - client.windowStartedAt >= options.windowMs) {
      if (!client) evictExpiredAndBounded(now);
      client = { count: 0, windowStartedAt: now, lastSeenAt: now };
      clients.set(key, client);
    }
    if (client.count >= options.requestsPerClient) {
      return {
        ok: false,
        status: 429,
        message: "Too many requests from this client. Try again shortly.",
        retryAfterSeconds: retryAfter(client, now),
      };
    }

    // Count attempts before checking concurrency so retry storms are bounded.
    client.count += 1;
    client.lastSeenAt = now;
    globalRate.count += 1;
    globalRate.lastSeenAt = now;

    if ((activeByClient.get(key) ?? 0) >= options.concurrentPerClient) {
      return {
        ok: false,
        status: 429,
        message: "Too many requests are already running for this client.",
        retryAfterSeconds: 1,
      };
    }
    if (activeGlobally >= options.concurrentGlobally) {
      return {
        ok: false,
        status: 503,
        message: "The API is busy. Try again shortly.",
        retryAfterSeconds: 1,
      };
    }

    activeGlobally += 1;
    activeByClient.set(key, (activeByClient.get(key) ?? 0) + 1);
    let released = false;
    return {
      ok: true,
      release: () => {
        if (released) return;
        released = true;
        activeGlobally -= 1;
        const remaining = (activeByClient.get(key) ?? 1) - 1;
        if (remaining <= 0) activeByClient.delete(key);
        else activeByClient.set(key, remaining);
      },
    };
  }

  return async function guard(
    request: Request,
    handler: ToolApiHandler,
  ): Promise<Response> {
    const requestId = options.requestId();
    let response: Response;

    if (request.method !== "POST") {
      response = jsonResponse({ error: "POST only", requestId }, 405, {
        Allow: "POST",
      });
      return withResponseHeaders(response, requestId);
    }
    if (!isJsonRequest(request)) {
      response = jsonResponse(
        { error: "Content-Type must be application/json.", requestId },
        415,
      );
      return withResponseHeaders(response, requestId);
    }

    const declaredSize = declaredBodyTooLarge(request, options.maxBodyBytes);
    if (declaredSize === "invalid") {
      response = jsonResponse({ error: "Invalid Content-Length.", requestId }, 400);
      return withResponseHeaders(response, requestId);
    }
    if (declaredSize === "too-large") {
      response = jsonResponse(
        {
          error: `Request body exceeds ${options.maxBodyBytes} bytes.`,
          requestId,
        },
        413,
      );
      return withResponseHeaders(response, requestId);
    }

    const decision = acquire(request);
    if (!decision.ok) {
      response = jsonResponse(
        { error: decision.message ?? "Request rejected.", requestId },
        decision.status ?? 429,
        decision.retryAfterSeconds
          ? { "Retry-After": String(decision.retryAfterSeconds) }
          : undefined,
      );
      return withResponseHeaders(response, requestId);
    }

    try {
      let body: Uint8Array | null;
      try {
        body = await readBoundedBody(request, options.maxBodyBytes);
      } catch {
        response = jsonResponse({ error: "Could not read request body.", requestId }, 400);
        return withResponseHeaders(response, requestId);
      }
      if (body === null) {
        response = jsonResponse(
          {
            error: `Request body exceeds ${options.maxBodyBytes} bytes.`,
            requestId,
          },
          413,
        );
        return withResponseHeaders(response, requestId);
      }

      const guardedRequest = cloneRequestWithBody(request, body, requestId);
      try {
        response = await handler(guardedRequest);
      } catch {
        // Do not log request bodies or echo handler errors. The request ID lets
        // deployment-level, payload-free telemetry correlate a failure.
        response = jsonResponse(
          { error: "Internal API error.", requestId },
          500,
        );
      }
      return withResponseHeaders(response, requestId);
    } finally {
      decision.release?.();
    }
  };
}

export const guardToolApiRequest = createToolApiGuard();
