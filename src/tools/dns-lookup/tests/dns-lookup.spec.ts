import { describe, expect, it } from "vitest";
import { formatAnswer } from "../engine/format";
import { isRecordType, normalizeHostname } from "../engine/validate";
import { dnsLookupHandler } from "../server/lookup";

describe("normalizeHostname", () => {
  it("lowercases and strips scheme, path and trailing dot", () => {
    expect(normalizeHostname("  HTTPS://Example.COM/path ")).toBe("example.com");
    expect(normalizeHostname("example.com.")).toBe("example.com");
  });

  it("accepts underscore labels such as _dmarc", () => {
    expect(normalizeHostname("_dmarc.example.com")).toBe("_dmarc.example.com");
  });

  it("rejects malformed names", () => {
    expect(normalizeHostname("")).toBeNull();
    expect(normalizeHostname("bad..dots.com")).toBeNull();
    expect(normalizeHostname("-leading.example.com")).toBeNull();
    expect(normalizeHostname("spa ce.com")).toBeNull();
    expect(normalizeHostname(`${"a".repeat(64)}.com`)).toBeNull();
    expect(normalizeHostname(`${"a".repeat(63)}.com`)).toBe(`${"a".repeat(63)}.com`);
  });
});

describe("isRecordType", () => {
  it("accepts supported types only", () => {
    expect(isRecordType("MX")).toBe(true);
    expect(isRecordType("PTR")).toBe(false);
  });
});

describe("formatAnswer", () => {
  it("formats each record shape into one line", () => {
    expect(formatAnswer("MX", { priority: 10, exchange: "mx.example.com" })).toBe("10 mx.example.com");
    expect(
      formatAnswer("SOA", {
        nsname: "ns1.example.com",
        hostmaster: "admin.example.com",
        serial: 2024010101,
        refresh: 1,
        retry: 1,
        expire: 1,
        minttl: 1,
      }),
    ).toBe("ns1.example.com admin.example.com serial=2024010101");
    expect(formatAnswer("CAA", { critical: 1, issue: "letsencrypt.org" })).toBe('critical issue "letsencrypt.org"');
    expect(formatAnswer("TXT", "v=spf1 -all")).toBe("v=spf1 -all");
  });
});

describe("dnsLookupHandler validation", () => {
  const post = (body: unknown) =>
    new Request("http://localhost/api/tools/dns-lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  it("rejects non-POST requests", async () => {
    const response = await dnsLookupHandler(new Request("http://localhost/api/tools/dns-lookup"));
    expect(response.status).toBe(405);
  });

  it("rejects bad names and unknown types before any DNS query", async () => {
    expect((await dnsLookupHandler(post({ name: "not a host", type: "A" }))).status).toBe(400);
    expect((await dnsLookupHandler(post({ name: "example.com", type: "PTR" }))).status).toBe(400);
  });
});
