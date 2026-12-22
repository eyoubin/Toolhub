import { describe, expect, it } from "vitest";
import {
  isPublicIPv4,
  parsePortSpec,
  serviceName,
  toPortCsv,
} from "../engine/ports";

describe("Port spec parsing", () => {
  it("parses comma-separated ports and dedupes", () => {
    expect(parsePortSpec("22, 80, 443, 80", 200)).toEqual({
      ports: [22, 80, 443],
      invalid: [],
      truncated: false,
    });
  });
  it("expands ranges", () => {
    expect(parsePortSpec("8000-8003", 200).ports).toEqual([8000, 8001, 8002, 8003]);
  });
  it("mixes singles and ranges in order", () => {
    expect(parsePortSpec("443, 8000-8002, 22", 200).ports).toEqual([
      443, 8000, 8001, 8002, 22,
    ]);
  });
  it("flags invalid tokens", () => {
    const result = parsePortSpec("80, abc, 99999, 0", 200);
    expect(result.ports).toEqual([80]);
    expect(result.invalid).toEqual(["abc", "99999", "0"]);
  });
  it("truncates at maxPorts", () => {
    const result = parsePortSpec("1-10", 3);
    expect(result.ports).toEqual([1, 2, 3]);
    expect(result.truncated).toBe(true);
  });
});

describe("Public IP guard (SSRF protection)", () => {
  it("accepts public IPs", () => {
    expect(isPublicIPv4("8.8.8.8")).toBe(true);
    expect(isPublicIPv4("82.22.174.119")).toBe(true);
    expect(isPublicIPv4("203.0.113.55")).toBe(true);
  });
  it("rejects private, loopback and internal ranges", () => {
    expect(isPublicIPv4("127.0.0.1")).toBe(false);
    expect(isPublicIPv4("10.0.0.5")).toBe(false);
    expect(isPublicIPv4("192.168.1.1")).toBe(false);
    expect(isPublicIPv4("172.16.0.9")).toBe(false);
    expect(isPublicIPv4("172.31.255.255")).toBe(false);
    expect(isPublicIPv4("169.254.1.1")).toBe(false);
    expect(isPublicIPv4("100.100.1.1")).toBe(false);
    expect(isPublicIPv4("224.0.0.1")).toBe(false);
    expect(isPublicIPv4("240.0.0.1")).toBe(false);
    expect(isPublicIPv4("0.0.0.0")).toBe(false);
  });
  it("rejects malformed inputs", () => {
    expect(isPublicIPv4("not-an-ip")).toBe(false);
    expect(isPublicIPv4("1.2.3")).toBe(false);
    expect(isPublicIPv4("1.2.3.256")).toBe(false);
  });
});

describe("Service names", () => {
  it("maps well-known ports", () => {
    expect(serviceName(22)).toBe("SSH");
    expect(serviceName(443)).toBe("HTTPS");
    expect(serviceName(3306)).toBe("MySQL");
  });
  it("returns empty for unknown ports", () => {
    expect(serviceName(65534)).toBe("");
  });
});

describe("CSV export", () => {
  it("builds proper rows", () => {
    const csv = toPortCsv([
      { ip: "8.8.8.8", port: 53, status: "open", service: "DNS" },
      { ip: "1.2.3.4", port: 9999, status: "closed", service: "" },
    ]);
    expect(csv).toBe(
      "ip,port,service,status\n8.8.8.8,53,DNS,open\n1.2.3.4,9999,,closed",
    );
  });
});
