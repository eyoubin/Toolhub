import { describe, expect, it } from "vitest";
import { describeSubnet, ipToInt, parseCidr, prefixToMask, splitSubnet } from "../engine/subnet";

describe("ipToInt", () => {
  it("parses dotted quads and rejects malformed input", () => {
    expect(ipToInt("192.168.1.10")).toBe(0xc0a8010a);
    expect(ipToInt("256.1.1.1")).toBeNull();
    expect(ipToInt("1.2.3")).toBeNull();
    expect(ipToInt("1.2.3.x")).toBeNull();
  });
});

describe("prefixToMask", () => {
  it("handles the edge prefixes", () => {
    expect(prefixToMask(0)).toBe(0);
    expect(prefixToMask(24)).toBe(0xffffff00);
    expect(prefixToMask(32)).toBe(0xffffffff);
  });
});

describe("parseCidr", () => {
  it("treats a bare address as /32 and rejects prefixes above 32", () => {
    expect(parseCidr("10.0.0.1")?.prefix).toBe(32);
    expect(parseCidr("10.0.0.0/33")).toBeNull();
  });
});

describe("describeSubnet", () => {
  it("computes a /24 fully", () => {
    const info = describeSubnet("192.168.1.10/24");
    expect(info).toMatchObject({
      cidr: "192.168.1.0/24",
      network: "192.168.1.0",
      broadcast: "192.168.1.255",
      firstHost: "192.168.1.1",
      lastHost: "192.168.1.254",
      netmask: "255.255.255.0",
      wildcard: "0.0.0.255",
      totalAddresses: 256,
      usableHosts: 254,
      ipClass: "C",
      isPrivate: true,
    });
  });

  it("gives /31 two usable hosts and /32 one (RFC 3021)", () => {
    expect(describeSubnet("10.0.0.0/31")).toMatchObject({ usableHosts: 2, firstHost: "10.0.0.0", lastHost: "10.0.0.1" });
    expect(describeSubnet("10.0.0.5/32")).toMatchObject({ usableHosts: 1, network: "10.0.0.5" });
  });

  it("covers the whole IPv4 space at /0 without overflow", () => {
    const info = describeSubnet("0.0.0.0/0");
    expect(info).toMatchObject({ totalAddresses: 4294967296, broadcast: "255.255.255.255", netmask: "0.0.0.0" });
  });

  it("classifies public addresses correctly", () => {
    expect(describeSubnet("8.8.8.8/32")).toMatchObject({ ipClass: "A", isPrivate: false });
    expect(describeSubnet("172.20.0.1/16")).toMatchObject({ isPrivate: true });
  });
});

describe("splitSubnet", () => {
  it("splits a /24 into four /26 blocks", () => {
    const rows = splitSubnet("192.168.1.0/24", 26);
    expect(rows).toHaveLength(4);
    expect(rows?.[1]).toEqual({
      network: "192.168.1.64",
      broadcast: "192.168.1.127",
      firstHost: "192.168.1.65",
      lastHost: "192.168.1.126",
    });
  });

  it("refuses a split that is not smaller than the parent", () => {
    expect(splitSubnet("10.0.0.0/24", 24)).toBeNull();
    expect(splitSubnet("10.0.0.0/24", 16)).toBeNull();
  });

  it("caps the number of rows", () => {
    expect(splitSubnet("10.0.0.0/8", 16, 10)).toHaveLength(10);
  });
});
