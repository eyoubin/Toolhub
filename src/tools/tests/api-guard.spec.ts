import { describe, expect, it, vi } from "vitest";
import { createToolApiGuard } from "@/lib/tool-api-guard";

const url = "http://localhost/api/tools/example";

function jsonRequest(
  body = "{}",
  headers: Record<string, string> = {},
): Request {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

function testGuard(
  overrides: Parameters<typeof createToolApiGuard>[0] = {},
) {
  let id = 0;
  return createToolApiGuard({
    requestId: () => `request-${++id}`,
    ...overrides,
  });
}

async function expectSecurityHeaders(response: Response, requestId: string) {
  expect(response.headers.get("cache-control")).toBe("no-store, max-age=0");
  expect(response.headers.get("pragma")).toBe("no-cache");
  expect(response.headers.get("x-robots-tag")).toBe(
    "noindex, nofollow, noarchive",
  );
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  expect(response.headers.get("x-request-id")).toBe(requestId);
}

describe("tool API dispatcher guard", () => {
  it("accepts only POST and does not call the handler for another method", async () => {
    const handler = vi.fn(async () => Response.json({ ok: true }));
    const response = await testGuard()(
      new Request(url, { method: "GET" }),
      handler,
    );

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
    expect(handler).not.toHaveBeenCalled();
    await expectSecurityHeaders(response, "request-1");
  });

  it("requires an application/json or +json media type", async () => {
    const handler = vi.fn(async () => Response.json({ ok: true }));
    const guard = testGuard();

    const missing = await guard(
      new Request(url, { method: "POST", body: "{}" }),
      handler,
    );
    expect(missing.status).toBe(415);

    const text = await guard(
      new Request(url, {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: "{}",
      }),
      handler,
    );
    expect(text.status).toBe(415);

    const problemJson = await guard(
      new Request(url, {
        method: "POST",
        headers: { "content-type": "application/problem+json; charset=utf-8" },
        body: "{}",
      }),
      handler,
    );
    expect(problemJson.status).toBe(200);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("rejects an excessive Content-Length before reading or dispatching", async () => {
    const handler = vi.fn(async () => Response.json({ ok: true }));
    const guard = testGuard({ maxBodyBytes: 8 });
    const request = jsonRequest("{}", { "content-length": "9" });
    const jsonSpy = vi.spyOn(request, "json");

    const response = await guard(request, handler);

    expect(response.status).toBe(413);
    expect(jsonSpy).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
  });

  it("also bounds a streamed body when Content-Length is absent", async () => {
    const handler = vi.fn(async () => Response.json({ ok: true }));
    const response = await testGuard({ maxBodyBytes: 4 })(
      jsonRequest("12345"),
      handler,
    );

    expect(response.status).toBe(413);
    expect(handler).not.toHaveBeenCalled();
  });

  it("passes a replayable JSON request and generated request ID to handlers", async () => {
    const handler = vi.fn(async (request: Request) =>
      Response.json({
        body: await request.json(),
        requestId: request.headers.get("x-request-id"),
      }),
    );
    const response = await testGuard()(jsonRequest('{"value":42}'), handler);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      body: { value: 42 },
      requestId: "request-1",
    });
    await expectSecurityHeaders(response, "request-1");
  });

  it("overrides cache/robot headers returned by a handler", async () => {
    const response = await testGuard()(
      jsonRequest(),
      async () =>
        Response.json(
          { ok: true },
          {
            headers: {
              "cache-control": "public, max-age=3600",
              "x-robots-tag": "index",
            },
          },
        ),
    );

    await expectSecurityHeaders(response, "request-1");
  });

  it("rate limits per client in a bounded fixed window", async () => {
    let now = 1_000;
    const handler = vi.fn(async () => Response.json({ ok: true }));
    const guard = testGuard({
      now: () => now,
      requestsPerClient: 2,
      requestsGlobally: 10,
      windowMs: 1_000,
    });

    expect((await guard(jsonRequest(), handler)).status).toBe(200);
    expect((await guard(jsonRequest(), handler)).status).toBe(200);
    const limited = await guard(jsonRequest(), handler);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("1");

    now += 1_000;
    expect((await guard(jsonRequest(), handler)).status).toBe(200);
  });

  it("limits concurrent work and releases the slot after completion", async () => {
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const slowHandler = vi.fn(async () => {
      await pending;
      return Response.json({ ok: true });
    });
    const guard = testGuard({
      concurrentPerClient: 1,
      concurrentGlobally: 2,
      requestsPerClient: 10,
    });

    const first = guard(jsonRequest(), slowHandler);
    await vi.waitFor(() => expect(slowHandler).toHaveBeenCalledTimes(1));
    const concurrent = await guard(jsonRequest(), slowHandler);
    expect(concurrent.status).toBe(429);
    expect(concurrent.headers.get("retry-after")).toBe("1");

    finish();
    expect((await first).status).toBe(200);
    expect((await guard(jsonRequest(), slowHandler)).status).toBe(200);
  });

  it("returns a generic error without exposing thrown payload details", async () => {
    const response = await testGuard()(jsonRequest('{"secret":"value"}'), async () => {
      throw new Error("secret=value");
    });
    const body = await response.text();

    expect(response.status).toBe(500);
    expect(body).not.toContain("secret");
    expect(body).not.toContain("value");
    expect(body).toContain("request-1");
  });
});
