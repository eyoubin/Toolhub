import { describe, expect, it } from "vitest";
import {
  compressAddress,
  describePrefix,
  expandAddress,
  groupDigits,
  MAX_LISTED_SUBNETS,
  MAX_SPLIT_DELTA,
  parseIpv6Address,
  parsePrefixInput,
  splitPrefix,
} from "../engine/ipv6";

const ok = (r: { ok: boolean; value?: bigint }) => {
  expect(r.ok).toBe(true);
  return (r as { ok: true; value: bigint }).value;
};

describe("parseIpv6Address", () => {
  it("parses the full eight-group form", () => {
    const value = ok(parseIpv6Address("2001:0db8:0000:0000:0000:0000:0000:0001"));
    expect(expandAddress(value)).toBe("2001:0db8:0000:0000:0000:0000:0000:0001");
  });

  it("parses single-:: compression, including leading and trailing positions", () => {
    expect(expandAddress(ok(parseIpv6Address("2001:db8::1")))).toBe(
      "2001:0db8:0000:0000:0000:0000:0000:0001",
    );
    expect(expandAddress(ok(parseIpv6Address("::1")))).toBe(
      "0000:0000:0000:0000:0000:0000:0000:0001",
    );
    expect(expandAddress(ok(parseIpv6Address("1::")))).toBe(
      "0001:0000:0000:0000:0000:0000:0000:0000",
    );
    expect(expandAddress(ok(parseIpv6Address("::")))).toBe(
      "0000:0000:0000:0000:0000:0000:0000:0000",
    );
  });

  it("round-trips tricky compression cases", () => {
    for (const text of [
      "2001:db8::",
      "::2001:db8",
      "2001::db8:1",
      "0:0:1:0:0:2:0:0",
      "fe80::a:b:c:d",
      "1:2:3:4:5:6:7:8",
    ]) {
      const value = ok(parseIpv6Address(text));
      expect(compressAddress(value)).toBe(compressAddress(ok(parseIpv6Address(compressAddress(value)))));
      expect(expandAddress(ok(parseIpv6Address(expandAddress(value))))).toBe(expandAddress(value));
    }
  });

  it("compresses RFC 5952-style with the leftmost longest zero run", () => {
    // 0:0:1:0:0:2:0:0 has two equal 2-runs; the leftmost one collapses.
    const value = ok(parseIpv6Address("0:0:1:0:0:2:0:0"));
    expect(compressAddress(value)).toBe("::1:0:0:2:0:0");
    expect(compressAddress(ok(parseIpv6Address("2001:db8:0:0:0:0:0:1")))).toBe("2001:db8::1");
    expect(compressAddress(ok(parseIpv6Address("1:2:3:4:5:6:7:8")))).toBe("1:2:3:4:5:6:7:8");
  });

  it("never compresses a single zero group", () => {
    expect(compressAddress(ok(parseIpv6Address("2001:db8:1:2:3:4:5:0")))).toBe(
      "2001:db8:1:2:3:4:5:0",
    );
  });

  it("accepts an embedded IPv4 tail as a standard IPv6 value", () => {
    const value = ok(parseIpv6Address("::ffff:192.0.2.1"));
    expect(expandAddress(value)).toBe("0000:0000:0000:0000:0000:ffff:c000:0201");
    expect(compressAddress(value)).toBe("::ffff:c000:201");
    const mapped = ok(parseIpv6Address("64:ff9b::192.0.2.33"));
    expect(compressAddress(mapped)).toBe("64:ff9b::c000:221");
  });

  it("gives precise errors for garbage input", () => {
    const errorOf = (input: string) => {
      const parsed = parseIpv6Address(input);
      return parsed.ok ? "" : parsed.error;
    };
    expect(errorOf("")).toBe("Enter an IPv6 address.");
    expect(errorOf("2001:db8::1::2")).toContain("Only one '::'");
    expect(errorOf("2001:db8:1:2:3:4:5:6:7")).toContain("Expected 8 groups");
    expect(errorOf("2001:db8:::1")).toContain("Empty address group");
    expect(errorOf("2001:db8::zzzz")).toContain("not valid hexadecimal");
    expect(errorOf("2001:db8::12345")).toContain("longer than four hex digits");
    expect(errorOf("2001:db8::1:")).toContain("Empty address group");
    expect(errorOf("fe80::1%eth0")).toContain("Zone indices");
    expect(errorOf("192.0.2.1")).toContain("looks like an IPv4 address");
    expect(errorOf("::ffff:192.0.2.256")).toContain("above 255");
    expect(errorOf("1:2:3:4:5:6:7:8::")).toContain("already complete");
  });
});

describe("parsePrefixInput", () => {
  it("treats a bare address as /128 and validates the prefix range", () => {
    expect(parsePrefixInput("2001:db8::1")).toMatchObject({ ok: true });
    const bare = parsePrefixInput("2001:db8::1");
    expect(bare.ok ? bare.parsed.prefix : -1).toBe(128);
    expect(parsePrefixInput("2001:db8::/129")).toMatchObject({
      ok: false,
      error: "Prefix /129 is above the maximum /128.",
    });
    const prefixError = (input: string) => {
      const parsed = parsePrefixInput(input);
      return parsed.ok ? "" : parsed.error;
    };
    expect(prefixError("2001:db8::/abc")).toContain("must be a number");
  });
});

describe("describePrefix", () => {
  it("computes network, first, and last for 2001:db8::/32", () => {
    const info = describePrefix("2001:db8::/32");
    expect(info.ok).toBe(true);
    if (!info.ok) return;
    expect(info.info.cidr).toBe("2001:db8::/32");
    expect(info.info.network).toBe("2001:db8::");
    expect(info.info.firstAddress).toBe("2001:db8::");
    expect(info.info.lastAddress).toBe("2001:db8:ffff:ffff:ffff:ffff:ffff:ffff");
    expect(info.info.totalAddresses).toBe(BigInt("79228162514264337593543950336"));
    expect(info.info.hostAddresses).toBe(BigInt("79228162514264337593543950334"));
    expect(info.info.hostConvention).toBe("standard");
  });

  it("masks host bits of a non-aligned input address", () => {
    const info = describePrefix("2001:db8::dead:beef/64");
    expect(info.ok ? info.info.network : "").toBe("2001:db8::");
    expect(info.ok ? info.info.lastAddress : "").toBe("2001:db8::ffff:ffff:ffff:ffff");
  });

  it("gives /64 exactly 2^64 - 2 host addresses", () => {
    const info = describePrefix("2001:db8::/64");
    expect(info.ok ? info.info.totalAddresses : BigInt(0)).toBe(BigInt("18446744073709551616"));
    expect(info.ok ? info.info.hostAddresses : BigInt(0)).toBe(BigInt("18446744073709551614"));
  });

  it("handles the /127 point-to-point and /128 single specials", () => {
    const p2p = describePrefix("2001:db8::/127");
    expect(p2p.ok ? p2p.info.hostAddresses : BigInt(0)).toBe(BigInt(2));
    expect(p2p.ok ? p2p.info.lastAddress : "").toBe("2001:db8::1");
    expect(p2p.ok ? p2p.info.hostConvention : "").toBe("point-to-point");
    const single = describePrefix("2001:db8::5/128");
    expect(single.ok ? single.info.hostAddresses : BigInt(0)).toBe(BigInt(1));
    expect(single.ok ? single.info.firstAddress : "").toBe("2001:db8::5");
    expect(single.ok ? single.info.lastAddress : "").toBe("2001:db8::5");
    expect(single.ok ? single.info.hostConvention : "").toBe("single");
  });

  it("covers the whole space at /0 with BigInt math", () => {
    const info = describePrefix("::/0");
    expect(info.ok ? info.info.lastAddress : "").toBe("ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff");
    expect(info.ok ? info.info.totalAddresses : BigInt(0)).toBe(
      BigInt("340282366920938463463374607431768211456"),
    );
  });

  it("surfaces parse errors", () => {
    expect(describePrefix("2001:db8::1::2")).toMatchObject({ ok: false });
  });
});

describe("groupDigits", () => {
  it("groups BigInt totals in threes", () => {
    expect(groupDigits(BigInt("18446744073709551614"))).toBe("18,446,744,073,709,551,614");
    expect(groupDigits(BigInt(999))).toBe("999");
  });
});

describe("splitPrefix", () => {
  it("splits 2001:db8::/32 at /34 into four aligned blocks", () => {
    const result = splitPrefix("2001:db8::/32", 34);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.result.rows).toHaveLength(4);
    expect(result.result.theoreticalTotal).toBe(BigInt(4));
    expect(result.result.omitted).toBe(BigInt(0));
    expect(result.result.truncated).toBe(false);
    expect(result.result.rows[0]).toEqual({
      subnet: "2001:db8::/34",
      firstAddress: "2001:db8::",
      lastAddress: "2001:db8:3fff:ffff:ffff:ffff:ffff:ffff",
    });
    expect(result.result.rows[3].subnet).toBe("2001:db8:c000::/34");
    expect(result.result.rows[3].firstAddress).toBe("2001:db8:c000::");
  });

  it("keeps BigInt boundaries exact across a /48 to /64 split", () => {
    const result = splitPrefix("2001:db8:1::/48", 64);
    expect(result.ok ? result.result.theoreticalTotal : BigInt(0)).toBe(BigInt(65536));
    expect(result.ok ? result.result.rows[1].subnet : "").toBe("2001:db8:1:1::/64");
    expect(result.ok ? result.result.rows[255].subnet : "").toBe("2001:db8:1:ff::/64");
  });

  it("caps listings at 256 rows and reports the omitted count", () => {
    const result = splitPrefix("2001:db8::/16", 32);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.result.rows).toHaveLength(MAX_LISTED_SUBNETS);
    expect(result.result.theoreticalTotal).toBe(BigInt(65536));
    expect(result.result.selected).toBe(MAX_LISTED_SUBNETS);
    expect(result.result.omitted).toBe(BigInt(65280));
    expect(result.result.truncated).toBe(true);
    expect(result.result.rows[255].subnet).toBe("2001:ff::/32");
  });

  it("honours a custom limit", () => {
    const result = splitPrefix("2001:db8::/16", 32, 10);
    expect(result.ok ? result.result.rows.length : 0).toBe(10);
    expect(result.ok ? result.result.omitted : BigInt(0)).toBe(BigInt(65526));
  });

  it("refuses non-widening, oversized, and over-deep splits", () => {
    const splitError = (input: string, target: number) => {
      const outcome = splitPrefix(input, target);
      return outcome.ok ? "" : outcome.error;
    };
    expect(splitError("2001:db8::/32", 32)).toContain("must be longer than /32");
    expect(splitError("2001:db8::/32", 16)).toContain("must be longer than /32");
    expect(splitError("2001:db8::/32", 129)).toContain("between /0 and /128");
    expect(splitError("2001:db8::/0", 64)).toContain(`capped at ${MAX_SPLIT_DELTA}`);
  });

  it("allows a split of exactly the maximum delta", () => {
    const result = splitPrefix("2001:db8::/32", 64);
    expect(result.ok ? result.result.rows.length : 0).toBe(MAX_LISTED_SUBNETS);
    expect(result.ok ? result.result.omitted : BigInt(0)).toBe(
      BigInt(4294967296) - BigInt(MAX_LISTED_SUBNETS),
    );
  });
});









