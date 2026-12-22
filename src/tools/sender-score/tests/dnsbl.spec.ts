import { describe, expect, it } from "vitest";
import {
  classifyCodes,
  codeMeaning,
  isRejectionCode,
  rejectionMeaning,
  reverseForZone,
  DNSBLS,
} from "../engine/dnsbl";

describe("DNSBL helpers", () => {
  it("reverses octets for each zone", () => {
    expect(reverseForZone("103.102.135.250", "zen.spamhaus.org")).toBe(
      "250.135.102.103.zen.spamhaus.org",
    );
    expect(reverseForZone("8.8.8.8", "bl.spamcop.net")).toBe(
      "8.8.8.8.bl.spamcop.net",
    );
  });
  it("rejects invalid IPs", () => {
    expect(reverseForZone("999.1.1.1", "zen.spamhaus.org")).toBeNull();
    expect(reverseForZone("not-an-ip", "zen.spamhaus.org")).toBeNull();
  });
  it("explains Spamhaus return codes", () => {
    expect(codeMeaning("zen.spamhaus.org", "127.0.0.3")).toContain("dropped");
    expect(codeMeaning("zen.spamhaus.org", "127.0.0.4")).toContain("hijacked");
    expect(codeMeaning("zen.spamhaus.org", "127.0.0.10")).toContain("PBL");
    expect(codeMeaning("b.barracudacentral.org", "127.0.0.2")).toBe("listed");
  });
  it("explains Spamhaus codes for DQS zones too", () => {
    expect(codeMeaning("k1234.zen.dqs.spamhaus.org", "127.0.0.2")).toContain(
      "spam source",
    );
  });
  it("ships 7 well-known blocklists with unique zones", () => {
    expect(DNSBLS).toHaveLength(7);
    const zones = DNSBLS.map((d) => d.zone);
    expect(new Set(zones).size).toBe(7);
    for (const entry of DNSBLS) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.info.length).toBeGreaterThan(0);
    }
  });
  it("gives Spamhaus an official per-IP check URL", () => {
    const zen = DNSBLS.find((d) => d.zone === "zen.spamhaus.org");
    expect(zen?.checkUrl?.("82.22.174.119")).toBe(
      "https://check.spamhaus.org/results/ip/82.22.174.119/",
    );
  });
});

describe("Query-rejection codes (127.255.255.x are NOT listings)", () => {
  it("flags rejection codes", () => {
    expect(isRejectionCode("127.255.255.254")).toBe(true);
    expect(isRejectionCode("127.255.255.252")).toBe(true);
    expect(isRejectionCode("127.0.0.2")).toBe(false);
    expect(isRejectionCode("127.0.0.11")).toBe(false);
  });
  it("explains the documented Spamhaus refusal codes", () => {
    expect(rejectionMeaning("127.255.255.254")).toContain("unauthorized");
    expect(rejectionMeaning("127.255.255.252")).toContain("public/open resolver");
    expect(rejectionMeaning("127.255.255.255")).toContain("rate");
  });
  it("classifies a rejection-only answer as blocked, never listed", () => {
    const verdict = classifyCodes("zen.spamhaus.org", ["127.255.255.254"]);
    expect(verdict.listed).toBe(false);
    expect(verdict.blocked).toBe(true);
    expect(verdict.meaning).toContain("unauthorized");
  });
  it("classifies a real listing as listed even when mixed with rejections", () => {
    const verdict = classifyCodes("zen.spamhaus.org", [
      "127.0.0.4",
      "127.255.255.254",
    ]);
    expect(verdict.listed).toBe(true);
    expect(verdict.blocked).toBe(false);
    expect(verdict.meaning).toContain("hijacked");
  });
  it("classifies an empty answer as clean", () => {
    const verdict = classifyCodes("bl.spamcop.net", []);
    expect(verdict).toEqual({ listed: false, blocked: false, meaning: "" });
  });
});
