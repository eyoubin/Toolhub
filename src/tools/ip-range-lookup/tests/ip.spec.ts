import { describe, expect, it } from "vitest";
import {
  CHUNK_PREFIXES,
  MAX_PUBLIC_CHUNKS,
  countryName,
  ipToNumber,
  numberToIp,
  parseCidr,
  parseInput,
  rangeToCidrs,
  splitIntoChunks,
  toCsv,
} from "../engine/ip";

describe("IP primitives", () => {
  it("converts IPs to numbers and back", () => {
    expect(ipToNumber("66.172.34.62")).toBe(0x42ac223e);
    expect(numberToIp(0x42ac223e)).toBe("66.172.34.62");
    expect(ipToNumber("256.1.1.1")).toBeNull();
    expect(ipToNumber("1.2.3")).toBeNull();
  });

  it("parses and normalizes CIDRs (host bits zeroed)", () => {
    expect(parseCidr("66.172.34.62")?.cidr).toBe("66.172.34.62/32");
    expect(parseCidr("66.172.34.99/24")?.cidr).toBe("66.172.34.0/24");
    const block = parseCidr("10.0.0.0/8");
    expect(block?.first).toBe("10.0.0.0");
    expect(block?.last).toBe("10.255.255.255");
    expect(block?.count).toBe(2 ** 24);
    expect(parseCidr("1.2.3.4/33")).toBeNull();
    expect(parseCidr("2001:db8::/32")).toBeNull();
  });
});

describe("Range → CIDR expansion", () => {
  it("expands a small range", () => {
    expect(rangeToCidrs(ipToNumber("10.0.0.0")!, ipToNumber("10.0.0.7")!)).toEqual([
      "10.0.0.0/29",
    ]);
    expect(rangeToCidrs(ipToNumber("10.0.0.0")!, ipToNumber("10.0.0.8")!)).toEqual([
      "10.0.0.0/29",
      "10.0.0.8/32",
    ]);
  });
  it("expands misaligned ranges", () => {
    expect(
      rangeToCidrs(ipToNumber("10.0.1.1")!, ipToNumber("10.0.1.1")!),
    ).toEqual(["10.0.1.1/32"]);
    const cidrs = rangeToCidrs(ipToNumber("10.0.0.5")!, ipToNumber("10.0.0.6")!);
    expect(cidrs).toEqual(["10.0.0.5/32", "10.0.0.6/32"]);
  });
  it("collapses an exactly-aligned /23 span into a single /23", () => {
    expect(
      rangeToCidrs(ipToNumber("45.12.0.0")!, ipToNumber("45.12.1.255")!),
    ).toEqual(["45.12.0.0/23"]);
  });
});

describe("Input parsing", () => {
  it("accepts mixed lines, commas and ranges, dedupes output", () => {
    const result = parseInput(
      "66.172.34.62\n66.172.34.0/24, 45.12.0.0-45.12.0.255\nbogus\n2001:db8::1",
    );
    expect(result.valid.map((v) => v.cidr)).toEqual([
      "66.172.34.62/32",
      "66.172.34.0/24",
      "45.12.0.0/24",
    ]);
    expect(result.invalid).toHaveLength(2);
    expect(result.invalid[0]?.reason).toBe("invalid IPv4/CIDR");
    expect(result.invalid[1]?.reason).toBe("IPv6 not supported yet");
  });
  it("accepts whitespace around a range separator", () => {
    const result = parseInput("10.0.0.0 - 10.0.0.255\n10.0.1.1\t-\t10.0.1.2");
    expect(result.valid.map((entry) => entry.cidr)).toEqual([
      "10.0.0.0/24",
      "10.0.1.1/32",
      "10.0.1.2/32",
    ]);
    expect(result.invalid).toEqual([]);
  });

  it("rejects oversized ranges", () => {
    const result = parseInput("1.0.0.0-2.255.255.255");
    expect(result.valid).toHaveLength(0);
    expect(result.invalid[0]?.reason).toContain("too large");
  });
});

describe("Chunk splitting", () => {
  it("exports every selectable prefix from /16 through /32", () => {
    expect(CHUNK_PREFIXES).toEqual([
      16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32,
    ]);
  });

  it("keeps a /16 boundary as one /16 chunk", () => {
    const result = splitIntoChunks([parseCidr("45.12.34.56/16")!], 16, 256);
    expect(result).toEqual({
      chunks: ["45.12.0.0/16"],
      theoreticalTotal: 1,
      selected: 1,
      omitted: 0,
      truncated: false,
    });
  });

  it("splits a /16 into /24 chunks", () => {
    const cidr = parseCidr("45.12.0.0/16")!;
    const result = splitIntoChunks([cidr], 24, 512);
    expect(result.chunks).toHaveLength(MAX_PUBLIC_CHUNKS);
    expect(result.chunks[0]).toBe("45.12.0.0/24");
    expect(result.chunks[1]).toBe("45.12.1.0/24");
    expect(result).toMatchObject({
      theoreticalTotal: 256,
      selected: 256,
      omitted: 0,
      truncated: false,
    });
  });

  it("handles /31 and /32 boundaries", () => {
    const block = parseCidr("10.0.0.4/31")!;
    expect(splitIntoChunks([block], 31, 256).chunks).toEqual(["10.0.0.4/31"]);
    expect(splitIntoChunks([block], 32, 256).chunks).toEqual([
      "10.0.0.4/32",
      "10.0.0.5/32",
    ]);
    expect(splitIntoChunks([parseCidr("10.0.0.5/32")!], 32, 256).chunks).toEqual([
      "10.0.0.5/32",
    ]);
  });

  it("reports cap metadata and always enforces the public maximum", () => {
    const cidr = parseCidr("45.12.0.0/16")!;
    const result = splitIntoChunks([cidr], 32, 10_000);
    expect(result.chunks).toHaveLength(MAX_PUBLIC_CHUNKS);
    expect(result).toMatchObject({
      theoreticalTotal: 65_536,
      selected: 256,
      omitted: 65_280,
      truncated: true,
    });

    const customCap = splitIntoChunks([cidr], 24, 10);
    expect(customCap.chunks).toHaveLength(10);
    expect(customCap).toMatchObject({
      theoreticalTotal: 256,
      selected: 10,
      omitted: 246,
      truncated: true,
    });
  });

  it("deduplicates overlapping expanded chunks before applying the cap", () => {
    const result = splitIntoChunks(
      [parseCidr("10.0.0.0/23")!, parseCidr("10.0.1.0/24")!],
      24,
      256,
    );
    expect(result.chunks).toEqual(["10.0.0.0/24", "10.0.1.0/24"]);
    expect(result).toMatchObject({
      theoreticalTotal: 2,
      selected: 2,
      omitted: 0,
      truncated: false,
    });
  });

  it("deduplicates narrow inputs covered by an expanded parent chunk", () => {
    const result = splitIntoChunks(
      [parseCidr("10.0.0.0/24")!, parseCidr("10.0.0.0/25")!],
      24,
      256,
    );
    expect(result).toMatchObject({
      chunks: ["10.0.0.0/24"],
      theoreticalTotal: 1,
      selected: 1,
      omitted: 0,
    });
  });

  it("keeps blocks already at or beyond target prefix", () => {
    const cidr = parseCidr("10.0.0.0/25")!;
    expect(splitIntoChunks([cidr], 24, 10).chunks).toEqual(["10.0.0.0/25"]);
    expect(splitIntoChunks([cidr], 26, 10).chunks).toEqual([
      "10.0.0.0/26",
      "10.0.0.64/26",
    ]);
  });
});

describe("CSV export", () => {
  it("escapes holders and includes provider website", () => {
    const csv = toCsv([
      { prefix: "1.2.3.0/24", asn: 4213, holder: 'EVOCATIVE "GLOBAL"', country: "us", announced: true, website: "https://evocative.com/" },
      { prefix: "5.6.7.0/24", asn: null, holder: "", country: "", announced: false },
    ]);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("prefix,country,asn,holder,website,announced");
    expect(lines[1]).toBe('1.2.3.0/24,us,AS4213,"EVOCATIVE ""GLOBAL""","https://evocative.com/",yes');
    expect(lines[2]).toBe("5.6.7.0/24,,,\"\",\"\",no");
  });
});

describe("Country names", () => {
  it("resolves ISO codes via Intl", () => {
    expect(countryName("us")).toBe("United States");
    expect(countryName("nl")).toBe("Netherlands");
  });
});
