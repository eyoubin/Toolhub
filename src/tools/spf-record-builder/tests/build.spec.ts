import { describe, expect, it } from "vitest";
import {
  buildSpfRecord,
  isValidHostname,
  isValidIp4WithPrefix,
  isValidIp6WithPrefix,
  renderMechanism,
  type SpfMechanismDraft,
} from "../engine/build";

const mech = (type: SpfMechanismDraft["type"], value = ""): SpfMechanismDraft => ({
  type,
  value,
});

describe("record synthesis", () => {
  it("joins every mechanism type with v=spf1 and the qualifier", () => {
    const result = buildSpfRecord({
      mechanisms: [
        mech("ip4", "192.0.2.10"),
        mech("ip4", "198.51.100.0/24"),
        mech("ip6", "2001:db8::1"),
        mech("include", "_spf.example.net"),
        mech("a"),
        mech("a", "mail.example.org/24"),
        mech("mx"),
        mech("mx", "backup.example.org/26"),
        mech("exists", "spool.example.com"),
      ],
      allQualifier: "~",
    });
    expect(result.record).toBe(
      "v=spf1 ip4:192.0.2.10 ip4:198.51.100.0/24 ip6:2001:db8::1 " +
        "include:_spf.example.net a a:mail.example.org/24 mx mx:backup.example.org/26 " +
        "exists:spool.example.com ~all",
    );
    expect(result.valid).toBe(true);
    expect(result.recordLength).toBe(result.record.length);
  });

  it("emits a bare ptr and appends redirect before all", () => {
    const result = buildSpfRecord({
      mechanisms: [mech("ptr", "example.com")],
      allQualifier: "-",
      redirect: "example.net",
    });
    expect(result.record).toBe(
      "v=spf1 ptr:example.com redirect=example.net -all",
    );
    expect(result.lookupCount).toBe(2);
  });

  it("outputs the selected qualifier for the final all (default ~)", () => {
    for (const qualifier of ["+", "-", "~", "?"] as const) {
      const result = buildSpfRecord({ mechanisms: [mech("ip4", "192.0.2.1")], allQualifier: qualifier });
      expect(result.record.endsWith(`${qualifier}all`)).toBe(true);
    }
  });
});

describe("lookup counting", () => {
  it("counts includes, a, mx, exists, ptr and redirect — never ip4/ip6", () => {
    const result = buildSpfRecord({
      mechanisms: [
        mech("include", "a.example.com"),
        mech("include", "b.example.com"),
        mech("ip4", "192.0.2.1"),
        mech("ip6", "2001:db8::1"),
        mech("a"),
        mech("mx"),
        mech("exists", "x.example.com"),
        mech("ptr"),
      ],
      allQualifier: "~",
    });
    expect(result.lookupCount).toBe(6);
    expect(result.overBudget).toBe(false);
  });

  it("counts one lookup per repeated lookup mechanism", () => {
    const result = buildSpfRecord({
      mechanisms: [mech("a"), mech("a", "one.example.com"), mech("a", "two.example.com")],
      allQualifier: "~",
    });
    expect(result.lookupCount).toBe(3);
  });

  it("flags over-budget drafts past 10 lookups", () => {
    const result = buildSpfRecord({
      mechanisms: Array.from({ length: 11 }, (_, i) => mech("include", `host${i}.example.com`)),
      allQualifier: "~",
    });
    expect(result.lookupCount).toBe(11);
    expect(result.overBudget).toBe(true);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("11 of 10"))).toBe(true);
  });
});

describe("duplicates", () => {
  it("rejects exact repeats case-insensitively", () => {
    const result = buildSpfRecord({
      mechanisms: [mech("include", "Spf.Example.com"), mech("include", "spf.example.com")],
      allQualifier: "~",
    });
    expect(result.duplicates).toEqual(["include:spf.example.com"]);
    expect(result.valid).toBe(false);
  });
  it("keeps distinct values and distinct types", () => {
    const result = buildSpfRecord({
      mechanisms: [mech("a", "one.example.com"), mech("mx", "one.example.com"), mech("a", "two.example.com")],
      allQualifier: "~",
    });
    expect(result.duplicates).toEqual([]);
    expect(result.valid).toBe(true);
  });
});

describe("malformed shapes", () => {
  it("rejects bad ip4 literals", () => {
    for (const value of ["999.1.1.1", "abc", "1.2.3", "1.2.3.4/33", "01.2.3.4", "1.2.3.4/8/9"]) {
      const result = buildSpfRecord({ mechanisms: [mech("ip4", value)], allQualifier: "~" });
      expect(result.valid, value).toBe(false);
      expect(result.errors[0], value).toContain("ip4");
    }
  });
  it("rejects bad include and exists hostnames", () => {
    for (const [type, value] of [
      ["include", "nodot"],
      ["include", ""],
      ["include", "bad-.example.com"],
      ["exists", "x..example.com"],
    ] as const) {
      const result = buildSpfRecord({ mechanisms: [mech(type, value)], allQualifier: "~" });
      expect(result.valid, `${type}:${value}`).toBe(false);
    }
  });
  it("rejects bad prefixes on a/mx and bad ip6", () => {
    expect(
      buildSpfRecord({ mechanisms: [mech("a", "mail.example.com/99")], allQualifier: "~" }).valid,
    ).toBe(false);
    expect(
      buildSpfRecord({ mechanisms: [mech("mx", "mail.example.com/abc")], allQualifier: "~" }).valid,
    ).toBe(false);
    expect(
      buildSpfRecord({ mechanisms: [mech("ip6", "2001::db8::1")], allQualifier: "~" }).valid,
    ).toBe(false);
  });
  it("guards an empty record", () => {
    const result = buildSpfRecord({ mechanisms: [], allQualifier: "~" });
    expect(result.record).toBe("");
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain("at least one mechanism");
  });
});

describe("warnings", () => {
  it("warns on +all and -all", () => {
    const plus = buildSpfRecord({ mechanisms: [mech("ip4", "192.0.2.1")], allQualifier: "+" });
    expect(plus.warnings.some((w) => w.includes("+all"))).toBe(true);
    const minus = buildSpfRecord({ mechanisms: [mech("ip4", "192.0.2.1")], allQualifier: "-" });
    expect(minus.warnings.some((w) => w.includes("-all"))).toBe(true);
  });
  it("warns on ptr and on records longer than 255 characters", () => {
    const ptr = buildSpfRecord({
      mechanisms: [mech("ptr", "example.com"), mech("ip4", "192.0.2.1")],
      allQualifier: "~",
    });
    expect(ptr.warnings.some((w) => w.includes("deprecated"))).toBe(true);
    const long = buildSpfRecord({
      mechanisms: Array.from({ length: 20 }, () =>
        mech("ip4", `10.1.2.3`),
      ),
      allQualifier: "~",
    });
    expect(long.recordLength).toBeGreaterThan(255);
    expect(long.warnings.some((w) => w.includes("255"))).toBe(true);
  });
});

describe("literal validators", () => {
  it("checks hostnames, ip4 and ip6 shapes", () => {
    expect(isValidHostname("spf.example.com")).toBe(true);
    expect(isValidHostname("_spf.example.com")).toBe(true);
    expect(isValidHostname("example")).toBe(false);
    expect(isValidIp4WithPrefix("192.0.2.1")).toBe(true);
    expect(isValidIp4WithPrefix("192.0.2.0/24")).toBe(true);
    expect(isValidIp4WithPrefix("256.0.2.1")).toBe(false);
    expect(isValidIp6WithPrefix("2001:db8::1")).toBe(true);
    expect(isValidIp6WithPrefix("2001:db8::1/64")).toBe(true);
    expect(isValidIp6WithPrefix("2001:db8:::1")).toBe(false);
    expect(isValidIp6WithPrefix("gggg::1")).toBe(false);
  });
  it("renders a/mx bare and prefixed forms", () => {
    expect(renderMechanism(mech("a"))).toBe("a");
    expect(renderMechanism(mech("mx", "/24"))).toBe("mx/24");
    expect(renderMechanism(mech("a", "mail.example.org/24"))).toBe("a:mail.example.org/24");
  });
});
