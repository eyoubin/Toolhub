import { describe, expect, it } from "vitest";
import { aggregateDomains } from "../server/aggregate";
import type { ResolveAddresses } from "../server/verification";

/** Deterministic fake resolver: maps domains to known answers. */
function fakeResolver(table: Record<string, string[]>): ResolveAddresses {
  return async (domain) => {
    const hit = table[domain.toLowerCase()];
    if (hit) return hit;
    throw new Error("ENOTFOUND");
  };
}

const IP = "82.22.174.119";

describe("Domain verification statuses", () => {
  it("CURRENT when the domain resolves to the target IP", async () => {
    const resolve = fakeResolver({
      "safetyarea.nl": [IP],
      "sacredwildleaf.premium-led.com": [IP],
    });
    const result = await aggregateDomains({
      ip: IP,
      ptrs: ["safetyarea.nl"],
      discoveries: [
        {
          domain: "sacredwildleaf.premium-led.com",
          source: "securitytrails",
          lastSeen: "2026-11-01T00:00:00Z",
        },
      ],
      resolveAddresses: resolve,
    });
    const byDomain = new Map(result.map((d) => [d.domain, d]));
    expect(byDomain.get("safetyarea.nl")?.status).toBe("CURRENT");
    expect(byDomain.get("sacredwildleaf.premium-led.com")?.status).toBe("CURRENT");
    expect(byDomain.get("sacredwildleaf.premium-led.com")?.sources).toContain("securitytrails");
    expect(byDomain.get("safetyarea.nl")?.sources).toContain("PTR");
  });

  it("HISTORICAL when the domain no longer points at the IP", async () => {
    const resolve = fakeResolver({
      "safetyarea.nl": [IP],
      "moved.example": ["1.2.3.4"],
    });
    const result = await aggregateDomains({
      ip: IP,
      ptrs: ["safetyarea.nl"],
      discoveries: [{ domain: "moved.example", source: "otx-passive-dns" }],
      resolveAddresses: resolve,
    });
    const byDomain = new Map(result.map((d) => [d.domain, d]));
    expect(byDomain.get("moved.example")?.status).toBe("HISTORICAL");
    expect(byDomain.get("moved.example")?.current).toBe(false);
  });

  it("UNVERIFIED when DNS resolution fails entirely", async () => {
    const resolve = fakeResolver({});
    const result = await aggregateDomains({
      ip: IP,
      ptrs: [],
      discoveries: [{ domain: "dead.example", source: "viewdns" }],
      resolveAddresses: resolve,
    });
    expect(result[0]?.status).toBe("UNVERIFIED");
  });

  it("merges the same domain discovered by two providers", async () => {
    const resolve = fakeResolver({ "safetyarea.nl": [IP] });
    const result = await aggregateDomains({
      ip: IP,
      ptrs: ["safetyarea.nl"],
      discoveries: [
        { domain: "safetyarea.nl", source: "hackertarget" },
        { domain: "safetyarea.nl", source: "otx-passive-dns", firstSeen: "2025-01-01" },
      ],
      resolveAddresses: resolve,
    });
    expect(result).toHaveLength(1);
    const sources = result[0]?.sources ?? [];
    expect(sources).toContain("PTR");
    expect(sources).toContain("hackertarget");
    expect(sources).toContain("otx-passive-dns");
    expect(result[0]?.firstSeen).toBe("2025-01-01");
  });

  it("sorts current associations first", async () => {
    const resolve = fakeResolver({
      "aaa-current.example": [IP],
      "zzz-historical.example": ["9.9.9.9"],
    });
    const result = await aggregateDomains({
      ip: IP,
      ptrs: [],
      discoveries: [
        { domain: "zzz-historical.example", source: "hackertarget" },
        { domain: "aaa-current.example", source: "hackertarget" },
      ],
      resolveAddresses: resolve,
    });
    expect(result[0]?.domain).toBe("aaa-current.example");
  });

  it("respects maxVerifications (overflow stays UNVERIFIED)", async () => {
    const resolve = fakeResolver({ "a.example": [IP] });
    const result = await aggregateDomains({
      ip: IP,
      ptrs: [],
      discoveries: [
        { domain: "a.example", source: "hackertarget" },
        { domain: "b.example", source: "hackertarget" },
        { domain: "c.example", source: "hackertarget" },
      ],
      resolveAddresses: resolve,
      maxVerifications: 1,
    });
    expect(result[0]?.status).toBe("CURRENT");
    expect(result[1]?.status).toBe("UNVERIFIED");
    expect(result[2]?.status).toBe("UNVERIFIED");
  });
});
