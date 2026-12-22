import { describe, expect, it, vi } from "vitest";
import {
  base64Encode,
  buildSnippets,
  HTTP_METHODS,
  MAX_BODY_BYTES,
  MAX_HEADERS,
  MAX_URL_LENGTH,
  shellQuote,
  validateRequest,
  type RequestInput,
  type SnippetId,
  type SnippetsResult,
  type ValidationErrorKind,
  type ValidationOptions,
} from "../engine";

function request(overrides: Partial<RequestInput> = {}): RequestInput {
  return {
    method: "GET",
    url: "https://example.com/",
    headers: [],
    ...overrides,
  };
}

function expectValidationOk(input: RequestInput, options?: ValidationOptions) {
  const result = validateRequest(input, options);
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(`Expected valid request but got ${result.kind}: ${result.message}`);
  }
  return result;
}

function expectValidationError(
  input: RequestInput,
  kind: ValidationErrorKind,
  options?: ValidationOptions,
) {
  const result = validateRequest(input, options);
  expect(result.ok).toBe(false);
  if (result.ok) {
    throw new Error("Expected validation error");
  }
  expect(result.kind).toBe(kind);
  expect(result.message.length).toBeGreaterThan(0);
  return result;
}

function expectSnippets(input: RequestInput, options?: ValidationOptions) {
  const result = buildSnippets(input, options);
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(`Expected snippets but got ${result.kind}: ${result.message}`);
  }
  return result;
}

function snippetCode(
  result: Extract<SnippetsResult, { ok: true }>,
  id: SnippetId,
): string {
  const snippet = result.snippets.find((entry) => entry.id === id);
  expect(snippet, `snippet ${id}`).toBeDefined();
  if (!snippet) {
    throw new Error(`Missing snippet ${id}`);
  }
  return snippet.code;
}

describe("validateRequest URL handling", () => {
  it("rejects an empty URL", () => {
    const result = expectValidationError(request({ url: "   " }), "empty-url");
    expect(result.field).toBe("url");
  });

  it("adds https:// to a scheme-less URL", () => {
    expect(expectValidationOk(request({ url: "example.com/api?x=1" })).normalized.url).toBe(
      "https://example.com/api?x=1",
    );
    expect(expectValidationOk(request({ url: "example.com" })).normalized.url).toBe(
      "https://example.com/",
    );
    expect(expectValidationOk(request({ url: "localhost:3000/api" })).normalized.url).toBe(
      "https://localhost:3000/api",
    );
  });

  it("rejects non-http schemes", () => {
    for (const url of ["ftp://example.com/file", "mailto:user@example.com", "file:///tmp/a.txt"]) {
      const result = expectValidationError(request({ url }), "unsupported-scheme");
      expect(result.field).toBe("url");
    }
  });

  it("rejects invalid URLs", () => {
    const bad = expectValidationError(request({ url: "not a url" }), "invalid-url");
    expect(bad.field).toBe("url");
    expectValidationError(request({ url: "https://" }), "invalid-url");
    expectValidationError(request({ url: "https://example.com/a\nb" }), "invalid-url");
  });

  it("enforces the 2,048 character URL limit", () => {
    expect(MAX_URL_LENGTH).toBe(2048);
    const base = "https://example.com/";
    const exact = base + "a".repeat(MAX_URL_LENGTH - base.length);
    expect(exact.length).toBe(MAX_URL_LENGTH);
    expect(expectValidationOk(request({ url: exact })).normalized.url).toBe(exact);
    const tooLong = `${exact}a`;
    const result = expectValidationError(request({ url: tooLong }), "too-large");
    expect(result.field).toBe("url");
  });
});

describe("validateRequest headers", () => {
  it("drops empty rows, trims values, and keeps duplicate names in order", () => {
    const result = expectValidationOk(
      request({
        headers: [
          { name: "", value: "" },
          { name: "   ", value: "   " },
          { name: "X-Dup", value: "  first  " },
          { name: "Accept", value: " application/json " },
          { name: "X-Dup", value: "second" },
        ],
      }),
    );
    expect(result.normalized.headers).toEqual([
      { name: "X-Dup", value: "first" },
      { name: "Accept", value: "application/json" },
      { name: "X-Dup", value: "second" },
    ]);
  });

  it("rejects invalid header names", () => {
    for (const name of ["Bad Name", "Bad:Name", "X\nY", ""]) {
      const headers = name === "" ? [{ name: "", value: "x" }] : [{ name, value: "x" }];
      const result = expectValidationError(request({ headers }), "invalid-header");
      expect(result.field).toBe("headers[0].name");
    }
  });

  it("rejects CR/LF in header values to prevent injection", () => {
    for (const value of ["a\r\nX-Injected: 1", "a\nb", "a\rb"]) {
      const result = expectValidationError(
        request({ headers: [{ name: "X-Safe", value }] }),
        "invalid-header",
      );
      expect(result.field).toBe("headers[0].value");
    }
  });

  it("allows empty header values and 50 headers, rejects 51", () => {
    expect(
      expectValidationOk(request({ headers: [{ name: "X-Empty", value: "" }] })).normalized.headers,
    ).toEqual([{ name: "X-Empty", value: "" }]);

    expect(MAX_HEADERS).toBe(50);
    const fifty = Array.from({ length: 50 }, (_, index) => ({
      name: `X-H-${index}`,
      value: `v${index}`,
    }));
    expect(expectValidationOk(request({ headers: fifty })).normalized.headers).toHaveLength(50);

    const fiftyOne = [...fifty, { name: "X-H-50", value: "v50" }];
    const result = expectValidationError(request({ headers: fiftyOne }), "too-large");
    expect(result.field).toBe("headers");
  });
});

describe("validateRequest auth", () => {
  it("requires a non-empty username for basic auth", () => {
    for (const username of [undefined, "", "   "]) {
      const result = expectValidationError(
        request({ auth: { type: "basic", username, password: "secret" } }),
        "invalid-auth",
      );
      expect(result.field).toBe("auth.username");
    }

    const ok = expectValidationOk(
      request({ auth: { type: "basic", username: "alice", password: "" } }),
    );
    expect(ok.normalized.auth).toEqual({ type: "basic", username: "alice", password: "" });
  });

  it("rejects line breaks in basic credentials", () => {
    expectValidationError(
      request({ auth: { type: "basic", username: "ali\nce", password: "pw" } }),
      "invalid-auth",
    );
    expectValidationError(
      request({ auth: { type: "basic", username: "alice", password: "p\r\nw" } }),
      "invalid-auth",
    );
  });

  it("requires a non-empty token for bearer auth", () => {
    for (const token of [undefined, "", "   "]) {
      const result = expectValidationError(
        request({ auth: { type: "bearer", token } }),
        "invalid-auth",
      );
      expect(result.field).toBe("auth.token");
    }
    expectValidationError(
      request({ auth: { type: "bearer", token: "tok\nen" } }),
      "invalid-auth",
    );

    const ok = expectValidationOk(request({ auth: { type: "none" } }));
    expect(ok.normalized.auth).toEqual({ type: "none" });
    const implicit = expectValidationOk(request());
    expect(implicit.normalized.auth).toEqual({ type: "none" });
  });
});

describe("validateRequest body", () => {
  it("adds default content types for json, text, and form bodies", () => {
    const json = expectValidationOk(
      request({ method: "POST", body: { type: "json", content: "{\"ok\":true}" } }),
    );
    expect(json.normalized.body).toEqual({
      type: "json",
      content: "{\"ok\":true}",
      contentType: "application/json",
    });

    const text = expectValidationOk(
      request({ method: "POST", body: { type: "text", content: "hello" } }),
    );
    expect(text.normalized.body?.contentType).toBe("text/plain; charset=utf-8");

    const form = expectValidationOk(
      request({ method: "POST", body: { type: "form", content: "a=1&b=2" } }),
    );
    expect(form.normalized.body?.contentType).toBe("application/x-www-form-urlencoded");

    const none = expectValidationOk(
      request({ method: "POST", body: { type: "none", content: "ignored" } }),
    );
    expect(none.normalized.body).toBeUndefined();
  });

  it("does not duplicate Content-Type when the user provides one", () => {
    const result = expectValidationOk(
      request({
        method: "POST",
        headers: [{ name: "content-type", value: "application/vnd.api+json" }],
        body: { type: "json", content: "{\"ok\":true}" },
      }),
    );
    expect(result.normalized.body?.contentType).toBe("application/vnd.api+json");
    expect(result.normalized.headers).toEqual([
      { name: "content-type", value: "application/vnd.api+json" },
    ]);

    const built = buildSnippets({
      method: "POST",
      url: "https://example.com/",
      headers: [{ name: "Content-Type", value: "application/problem+json" }],
      body: { type: "json", content: "{}" },
    });
    expect(built.ok).toBe(true);
    if (built.ok) {
      const curl = snippetCode(built, "curl");
      expect(curl.match(/content-type/gi) ?? []).toHaveLength(1);
      expect(curl).toContain("-H 'Content-Type: application/problem+json'");
      expect(curl).not.toContain("application/json");
    }
  });

  it("reports JSON parse errors with a line and column when derivable", () => {
    const multiline = expectValidationError(
      request({
        method: "POST",
        body: { type: "json", content: "{\n  \"ok\": true,\n  \"broken\":\n}" },
      }),
      "invalid-json",
    );
    expect(multiline.field).toBe("body.content");
    expect(multiline.message).toContain("Invalid JSON body");
    expect(multiline.message).toContain("line 4, column 1");

    const singleLine = expectValidationError(
      request({ method: "POST", body: { type: "json", content: "{\"a\":}" } }),
      "invalid-json",
    );
    expect(singleLine.message).toContain("line 1, column 6");
  });

  it("accepts valid JSON with surrounding whitespace and preserves content", () => {
    const content = "  {\"name\": \"Widget\"}  ";
    const result = expectValidationOk(
      request({ method: "POST", body: { type: "json", content } }),
    );
    expect(result.normalized.body?.content).toBe(content);
  });

  it("limits body size using UTF-8 bytes and a maxBytes override", () => {
    expect(MAX_BODY_BYTES).toBe(204800);

    const tooBig = expectValidationError(
      request({ method: "POST", body: { type: "text", content: "0123456789" } }),
      "too-large",
      { maxBytes: 9 },
    );
    expect(tooBig.field).toBe("body");

    expect(
      expectValidationOk(
        request({ method: "POST", body: { type: "text", content: "0123456789" } }),
        { maxBytes: 10 },
      ).normalized.body?.content,
    ).toBe("0123456789");

    expectValidationError(
      request({ method: "POST", body: { type: "text", content: "e\u00e9" } }),
      "too-large",
      { maxBytes: 2 },
    );

    expectValidationError(
      request({
        method: "POST",
        body: { type: "text", content: "a".repeat(MAX_BODY_BYTES + 1) },
      }),
      "too-large",
    );
  });

  it("normalizes the follow redirects flag", () => {
    expect(expectValidationOk(request()).normalized.followRedirects).toBe(false);
    expect(
      expectValidationOk(request({ followRedirects: true })).normalized.followRedirects,
    ).toBe(true);
  });
});

describe("helpers", () => {
  it("quotes shell arguments with single-quote escaping", () => {
    expect(shellQuote("plain")).toBe("'plain'");
    expect(shellQuote("it's")).toBe("'it'\\''s'");
    expect(shellQuote("a b'c")).toBe("'a b'\\''c'");
    expect(shellQuote("https://example.com/?a=1&b=2")).toBe(
      "'https://example.com/?a=1&b=2'",
    );
  });

  it("base64 encodes UTF-8 credentials", () => {
    expect(base64Encode("user:pass")).toBe("dXNlcjpwYXNz");
    expect(base64Encode("alice:s3cret")).toBe("YWxpY2U6czNjcmV0");
    expect(base64Encode("\u00e9")).toBe("w6k=");
  });

  it("exposes the expected HTTP methods", () => {
    expect([...HTTP_METHODS]).toEqual([
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "HEAD",
      "OPTIONS",
    ]);
  });
});
describe("snippet builders: exact output", () => {
  it("builds the exact simple GET snippets", () => {
    const result = expectSnippets(
      request({ method: "GET", url: "https://example.com/api?page=2&limit=10" }),
    );
    expect(result.snippets.map((snippet) => snippet.id)).toEqual([
      "curl",
      "fetch",
      "python",
      "httpie",
    ]);
    expect(snippetCode(result, "curl")).toBe(
      "curl 'https://example.com/api?page=2&limit=10'",
    );
    expect(snippetCode(result, "fetch")).toBe(
      [
        "const response = await fetch(\"https://example.com/api?page=2&limit=10\", {",
        "  method: \"GET\",",
        "});",
        "const data = await response.text();",
      ].join("\n"),
    );
    expect(snippetCode(result, "python")).toBe(
      [
        "import requests",
        "",
        "response = requests.request(",
        "    \"GET\",",
        "    \"https://example.com/api?page=2&limit=10\",",
        "    allow_redirects=False,",
        ")",
        "print(response.status_code)",
        "print(response.text)",
      ].join("\n"),
    );
    expect(snippetCode(result, "httpie")).toBe(
      "http GET 'https://example.com/api?page=2&limit=10'",
    );
  });

  it("builds the exact POST JSON snippets with headers and bearer auth", () => {
    const result = expectSnippets(
      request({
        method: "POST",
        url: "https://api.example.com/v1/items",
        headers: [
          { name: "Accept", value: "application/json" },
          { name: "X-Trace", value: "abc" },
        ],
        auth: { type: "bearer", token: "tok_123" },
        body: { type: "json", content: "{\"name\":\"Widget\"}" },
      }),
    );

    expect(snippetCode(result, "curl")).toBe(
      [
        "curl -X POST 'https://api.example.com/v1/items' \\",
        "  -H 'Accept: application/json' \\",
        "  -H 'X-Trace: abc' \\",
        "  -H 'Authorization: Bearer tok_123' \\",
        "  -H 'Content-Type: application/json' \\",
        "  --data-raw '{\"name\":\"Widget\"}'",
      ].join("\n"),
    );

    expect(snippetCode(result, "fetch")).toBe(
      [
        "const response = await fetch(\"https://api.example.com/v1/items\", {",
        "  method: \"POST\",",
        "  headers: {",
        "    \"Accept\": \"application/json\",",
        "    \"X-Trace\": \"abc\",",
        "    \"Authorization\": \"Bearer tok_123\",",
        "    \"Content-Type\": \"application/json\",",
        "  },",
        "  body: \"{\\\"name\\\":\\\"Widget\\\"}\",",
        "});",
        "const data = await response.text();",
      ].join("\n"),
    );

    expect(snippetCode(result, "python")).toBe(
      [
        "import requests",
        "",
        "response = requests.request(",
        "    \"POST\",",
        "    \"https://api.example.com/v1/items\",",
        "    headers={",
        "        \"Accept\": \"application/json\",",
        "        \"X-Trace\": \"abc\",",
        "        \"Authorization\": \"Bearer tok_123\",",
        "        \"Content-Type\": \"application/json\",",
        "    },",
        "    data=\"{\\\"name\\\":\\\"Widget\\\"}\",",
        "    allow_redirects=False,",
        ")",
        "print(response.status_code)",
        "print(response.text)",
      ].join("\n"),
    );

    expect(snippetCode(result, "httpie")).toBe(
      "http POST 'https://api.example.com/v1/items' 'Accept: application/json' 'X-Trace: abc' 'Authorization: Bearer tok_123' 'Content-Type: application/json' <<< '{\"name\":\"Widget\"}'",
    );
  });

  it("builds the exact basic auth PUT snippets", () => {
    const result = expectSnippets(
      request({
        method: "PUT",
        url: "https://api.example.com/profile",
        auth: { type: "basic", username: "alice", password: "s3cret" },
        body: { type: "text", content: "hello" },
      }),
    );

    expect(snippetCode(result, "curl")).toBe(
      [
        "curl -X PUT 'https://api.example.com/profile' \\",
        "  -H 'Content-Type: text/plain; charset=utf-8' \\",
        "  -u 'alice:s3cret' \\",
        "  --data-raw 'hello'",
      ].join("\n"),
    );

    expect(snippetCode(result, "fetch")).toBe(
      [
        "const response = await fetch(\"https://api.example.com/profile\", {",
        "  method: \"PUT\",",
        "  headers: {",
        "    \"Authorization\": \"Basic YWxpY2U6czNjcmV0\",",
        "    \"Content-Type\": \"text/plain; charset=utf-8\",",
        "  },",
        "  body: \"hello\",",
        "});",
        "const data = await response.text();",
      ].join("\n"),
    );

    expect(snippetCode(result, "python")).toBe(
      [
        "import requests",
        "",
        "response = requests.request(",
        "    \"PUT\",",
        "    \"https://api.example.com/profile\",",
        "    headers={",
        "        \"Content-Type\": \"text/plain; charset=utf-8\",",
        "    },",
        "    auth=(\"alice\", \"s3cret\"),",
        "    data=\"hello\",",
        "    allow_redirects=False,",
        ")",
        "print(response.status_code)",
        "print(response.text)",
      ].join("\n"),
    );

    expect(snippetCode(result, "httpie")).toBe(
      "http PUT 'https://api.example.com/profile' --auth 'alice:s3cret' 'Content-Type: text/plain; charset=utf-8' <<< 'hello'",
    );
  });

  it("builds exact Python GET and POST snippets with basic auth", () => {
    const getResult = expectSnippets(
      request({
        method: "GET",
        url: "https://api.example.com/me",
        auth: { type: "basic", username: "user", password: "pass" },
      }),
    );
    expect(snippetCode(getResult, "python")).toBe(
      [
        "import requests",
        "",
        "response = requests.request(",
        "    \"GET\",",
        "    \"https://api.example.com/me\",",
        "    auth=(\"user\", \"pass\"),",
        "    allow_redirects=False,",
        ")",
        "print(response.status_code)",
        "print(response.text)",
      ].join("\n"),
    );

    const postResult = expectSnippets(
      request({
        method: "POST",
        url: "https://api.example.com/login",
        auth: { type: "basic", username: "user", password: "pass" },
        body: { type: "form", content: "grant_type=password&user=alice" },
      }),
    );
    expect(snippetCode(postResult, "python")).toBe(
      [
        "import requests",
        "",
        "response = requests.request(",
        "    \"POST\",",
        "    \"https://api.example.com/login\",",
        "    headers={",
        "        \"Content-Type\": \"application/x-www-form-urlencoded\",",
        "    },",
        "    auth=(\"user\", \"pass\"),",
        "    data=\"grant_type=password&user=alice\",",
        "    allow_redirects=False,",
        ")",
        "print(response.status_code)",
        "print(response.text)",
      ].join("\n"),
    );
  });

  it("escapes single quotes and keeps ampersands safe in shell snippets", () => {
    const result = expectSnippets(
      request({
        method: "GET",
        url: "https://example.com/search?q=a&b=c",
        headers: [{ name: "X-Owner", value: "O'Brien" }],
      }),
    );

    expect(snippetCode(result, "curl")).toBe(
      [
        "curl 'https://example.com/search?q=a&b=c' \\",
        "  -H 'X-Owner: O'\\''Brien'",
      ].join("\n"),
    );
    expect(snippetCode(result, "httpie")).toBe(
      "http GET 'https://example.com/search?q=a&b=c' 'X-Owner: O'\\''Brien'",
    );
  });

  it("adds -L, --follow, and redirect options according to followRedirects", () => {
    const followed = expectSnippets(
      request({ url: "example.com", followRedirects: true }),
    );
    expect(snippetCode(followed, "curl")).toBe("curl -L 'https://example.com/'");
    expect(snippetCode(followed, "httpie")).toBe(
      "http --follow GET 'https://example.com/'",
    );
    expect(snippetCode(followed, "python")).toBe(
      [
        "import requests",
        "",
        "response = requests.request(",
        "    \"GET\",",
        "    \"https://example.com/\",",
        ")",
        "print(response.status_code)",
        "print(response.text)",
      ].join("\n"),
    );
    expect(snippetCode(followed, "fetch")).not.toContain("redirect");

    const notFollowed = expectSnippets(
      request({ url: "example.com", followRedirects: false }),
    );
    expect(snippetCode(notFollowed, "curl")).toBe("curl 'https://example.com/'");
    expect(snippetCode(notFollowed, "httpie")).toBe("http GET 'https://example.com/'");
    expect(snippetCode(notFollowed, "python")).toContain("    allow_redirects=False,");

    const followedPost = expectSnippets(
      request({ method: "POST", url: "example.com", followRedirects: true }),
    );
    expect(snippetCode(followedPost, "curl")).toBe(
      "curl -L -X POST 'https://example.com/'",
    );
    expect(snippetCode(followedPost, "httpie")).toBe(
      "http --follow POST 'https://example.com/'",
    );
  });

  it("includes the same URL and headers in all four snippets", () => {
    const url = "https://api.example.com/v1/items?x=1&y=2";
    const result = expectSnippets(
      request({
        method: "POST",
        url,
        headers: [
          { name: "X-Alpha", value: "one" },
          { name: "X-Beta", value: "two" },
        ],
        body: { type: "text", content: "payload" },
      }),
    );

    expect(result.snippets).toHaveLength(4);
    for (const snippet of result.snippets) {
      expect(snippet.code).toContain(url);
      expect(snippet.code).toContain("X-Alpha");
      expect(snippet.code).toContain("one");
      expect(snippet.code).toContain("X-Beta");
      expect(snippet.code).toContain("two");
      expect(snippet.label.length).toBeGreaterThan(0);
      expect(snippet.language.length).toBeGreaterThan(0);
    }
  });

  it("escapes quotes and newlines in body literals per language", () => {
    const content = "say \"hi\"\nnext";
    const result = expectSnippets(
      request({
        method: "POST",
        url: "https://example.com/echo",
        body: { type: "text", content },
      }),
    );

    expect(snippetCode(result, "curl")).toContain(`--data-raw 'say "hi"\nnext'`);
    expect(snippetCode(result, "fetch")).toContain(`  body: ${JSON.stringify(content)},`);
    expect(snippetCode(result, "python")).toContain(`    data=${JSON.stringify(content)},`);
    expect(snippetCode(result, "httpie")).toContain(`<<< 'say "hi"\nnext'`);
  });

  it("is deterministic and returns the same snippets on repeated calls", () => {
    const input = request({
      method: "PATCH",
      url: "https://api.example.com/v1/items/42",
      headers: [{ name: "If-Match", value: "\"etag-1\"" }],
      auth: { type: "bearer", token: "secret-token" },
      body: { type: "json", content: "{\"stock\":3}" },
      followRedirects: true,
    });
    expect(buildSnippets(input)).toEqual(buildSnippets(input));
  });

  it("returns validation errors from buildSnippets and honors maxBytes", () => {
    const empty = buildSnippets(request({ url: "  " }));
    expect(empty.ok).toBe(false);
    if (!empty.ok) {
      expect(empty.kind).toBe("empty-url");
    }

    const tooLarge = buildSnippets(
      request({ method: "POST", body: { type: "text", content: "0123456789" } }),
      { maxBytes: 5 },
    );
    expect(tooLarge.ok).toBe(false);
    if (!tooLarge.ok) {
      expect(tooLarge.kind).toBe("too-large");
      expect(tooLarge.field).toBe("body");
    }
  });

  it("does not call network APIs while building snippets", () => {
    const names = ["fet" + "ch", "XML" + "HttpRequest", "Web" + "Socket", "send" + "Beacon"];
    const spies: Array<{
      name: string;
      spy: ReturnType<typeof vi.fn>;
      descriptor: PropertyDescriptor | undefined;
    }> = [];

    for (const name of names) {
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
      const spy = vi.fn();
      Object.defineProperty(globalThis, name, {
        value: spy,
        configurable: true,
        writable: true,
      });
      spies.push({ name, spy, descriptor });
    }

    try {
      const result = expectSnippets(
        request({
          method: "POST",
          url: "https://api.example.com/v1/items",
          headers: [{ name: "Accept", value: "application/json" }],
          auth: { type: "bearer", token: "tok_123" },
          body: { type: "json", content: "{\"name\":\"Widget\"}" },
        }),
      );
      expect(result.snippets).toHaveLength(4);
      for (const { spy } of spies) {
        expect(spy).not.toHaveBeenCalled();
      }
    } finally {
      for (const { name, descriptor } of spies) {
        if (descriptor) {
          Object.defineProperty(globalThis, name, descriptor);
        } else {
          Reflect.deleteProperty(globalThis, name);
        }
      }
    }
  });
});