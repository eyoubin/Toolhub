import { describe, expect, it } from "vitest";
import {
  DKIM_SELECTORS,
  isProbablyDkimKey,
  parseDmarc,
  parseSpf,
} from "../engine/records";

describe("parseSpf", () => {
  it("parses mechanisms, qualifiers and lookup count", () => {
    const parse = parseSpf(
      "v=spf1 ip4:203.0.113.0/24 include:_spf.google.com a mx -all",
    );
    expect(parse.valid).toBe(true);
    expect(parse.mechanisms).toHaveLength(5);
    expect(parse.lookupCount).toBe(3); // include, a, mx
    expect(parse.allPolicy).toBe("-all");
    expect(parse.mechanisms[1]?.qualifier).toBe("+"); // default pass
    expect(parse.mechanisms[1]?.value).toBe("_spf.google.com");
    expect(parse.errors).toHaveLength(0);
  });
  it("reads qualifiers ~ - ? +", () => {
    const parse = parseSpf("v=spf1 ~ip4:1.2.3.4 -ip4:5.6.7.8 ?include:x.com +all");
    expect(parse.mechanisms.map((m) => m.qualifier)).toEqual(["~", "-", "?", "+"]);
    expect(parse.allPolicy).toBe("+all");
    expect(parse.errors.some((e) => e.includes("+all"))).toBe(true);
  });
  it("handles redirect as one lookup", () => {
    const parse = parseSpf("v=spf1 redirect=example.com");
    expect(parse.redirect).toBe("example.com");
    expect(parse.lookupCount).toBe(1);
    expect(parse.allPolicy).toBe("redirect");
  });
  it("warns on missing all, neutral all and deprecated ptr", () => {
    expect(parseSpf("v=spf1 ip4:1.2.3.4").warnings.some((w) => w.includes("No \"all\""))).toBe(true);
    expect(parseSpf("v=spf1 ip4:1.2.3.4 ?all").warnings.some((w) => w.includes("neutral"))).toBe(true);
    expect(parseSpf("v=spf1 ptr +all").warnings.some((w) => w.includes("deprecated"))).toBe(true);
  });
  it("errors above 10 lookups", () => {
    const many = Array.from({ length: 11 }, (_, i) => `include:sub${i}.example.com`).join(" ");
    const parse = parseSpf(`v=spf1 ${many} -all`);
    expect(parse.lookupCount).toBe(11);
    expect(parse.errors.some((e) => e.includes("10 DNS lookups"))).toBe(true);
  });
  it("rejects non-SPF records", () => {
    const parse = parseSpf("some-domain-verification-token");
    expect(parse.valid).toBe(false);
    expect(parse.errors[0]).toContain("v=spf1");
  });
  it("parses CIDR suffixes on a and ip4", () => {
    const parse = parseSpf("v=spf1 a/24 ip4:1.2.3.4/24 mx/26 -all");
    expect(parse.mechanisms[0]?.value).toBe("24");
    expect(parse.mechanisms[1]?.value).toBe("1.2.3.4/24");
    expect(parse.mechanisms[2]?.value).toBe("26");
  });
});

describe("parseDmarc", () => {
  it("parses a full policy record", () => {
    const parse = parseDmarc(
      "v=DMARC1; p=reject; sp=quarantine; pct=50; rua=mailto:dmarc@x.com; adkim=s; aspf=r; fo=1",
    );
    expect(parse.valid).toBe(true);
    expect(parse.policy).toBe("reject");
    expect(parse.subdomainPolicy).toBe("quarantine");
    expect(parse.pct).toBe(50);
    expect(parse.rua).toBe("mailto:dmarc@x.com");
    expect(parse.adkim).toBe("s");
    expect(parse.warnings).toHaveLength(0);
  });
  it("flags monitoring-only policies and missing rua on enforcing", () => {
    const monitor = parseDmarc("v=DMARC1; p=none");
    expect(monitor.warnings.some((w) => w.includes("only monitors"))).toBe(true);
    const enforce = parseDmarc("v=DMARC1; p=quarantine");
    expect(enforce.warnings.some((w) => w.includes("rua="))).toBe(true);
  });
  it("errors on missing or invalid p and invalid pct values", () => {
    expect(parseDmarc("v=DMARC1").errors[0]).toContain("p=");
    expect(parseDmarc("v=DMARC1; p=soft").errors[0]).toContain("Invalid p=");
    for (const value of ["150", "-1", "1.5", "NaN", "Infinity", ""]) {
      const parse = parseDmarc(`v=DMARC1; p=none; pct=${value}`);
      expect(parse.valid, value).toBe(false);
      expect(parse.pct, value).toBeNull();
      expect(parse.errors.some((error) => error.includes("pct")), value).toBe(true);
    }
  });
  it("accepts only integer pct values from 0 through 100", () => {
    expect(parseDmarc("v=DMARC1; p=none; pct=0").pct).toBe(0);
    expect(parseDmarc("v=DMARC1; p=reject; pct=100; rua=mailto:a@b.test").pct).toBe(100);
    expect(parseDmarc("v=DMARC1; p=none; pct=001").pct).toBe(1);
  });
});

describe("DKIM helpers", () => {
  it("lists 20+ common selectors with default included", () => {
    expect(DKIM_SELECTORS.length).toBeGreaterThanOrEqual(20);
    expect(DKIM_SELECTORS).toContain("default");
  });
  it("recognizes DKIM keys", () => {
    expect(isProbablyDkimKey("v=DKIM1; k=rsa; p=MIIBIjANBgkq")).toBe(true);
    expect(isProbablyDkimKey("p=MIIBIjANBgkqhkiG9w0BAQ")).toBe(true);
    expect(isProbablyDkimKey("hello world")).toBe(false);
  });
});
