import { describe, expect, it } from "vitest";
import { reverseName } from "../server/providers/ptr";
import { extractDomains } from "../server/providers/keyed-providers";

describe("IPv6 reverse names (Engine A)", () => {
  it("builds nibble ip6.arpa for a full address", () => {
    const name = reverseName("2001:db8::1");
    expect(name).toBe(
      "1.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.8.b.d.0.1.0.0.2.ip6.arpa",
    );
  });
  it("builds in-addr.arpa for IPv4", () => {
    expect(reverseName("82.22.174.119")).toBe(
      "119.174.22.82.in-addr.arpa",
    );
  });
  it("returns null for garbage", () => {
    expect(reverseName("not-an-ip")).toBeNull();
    expect(reverseName("1.2.3.999")).toBeNull();
  });
});

describe("Keyed provider response parsing (defensive)", () => {
  it("extracts domains from SecurityTrails-style shapes", () => {
    const data = {
      records: [
        { hostnames: ["sacredwildleaf.premium-led.com", "safetyarea.nl"] },
      ],
    };
    const domains = extractDomains(data).map((d) => d.domain);
    expect(domains).toContain("sacredwildleaf.premium-led.com");
    expect(domains).toContain("safetyarea.nl");
  });

  it("extracts ViewDNS-style {name: ...} entries", () => {
    const data = {
      response: { domains: [{ name: "example.com" }, { name: "other.org" }] },
    };
    const domains = extractDomains(data).map((d) => d.domain);
    expect(domains).toEqual(["example.com", "other.org"]);
  });

  it("extracts DNSDB-style rrname + timestamps", () => {
    const data = {
      lines: [
        {
          obj: {
            rrname: "sacredwildleaf.premium-led.com.",
            rrtype: "A",
            time_first: 1700000000,
            time_last: 1730000000,
          },
        },
      ],
    };
    const found = extractDomains(data.lines);
    expect(found).toHaveLength(1);
    expect(found[0]?.domain).toBe("sacredwildleaf.premium-led.com");
    expect(found[0]?.firstSeen).toContain("2023");
    expect(found[0]?.lastSeen).toContain("2024");
  });

  it("normalizes case and trailing dots, dedupes", () => {
    const data = { a: ["Example.COM.", "example.com"] };
    expect(extractDomains(data)).toHaveLength(1);
    expect(extractDomains(data)[0]?.domain).toBe("example.com");
  });

  it("ignores non-domain strings", () => {
    const data = { note: "this is not a domain, it has spaces" };
    expect(extractDomains(data)).toHaveLength(0);
  });
});
