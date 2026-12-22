import { describe, expect, it } from "vitest";
import {
  buildDmarcRecord,
  DMARC_PRESETS,
  validateRua,
  type DmarcBuildInput,
} from "../engine/build";

const base: DmarcBuildInput = { policy: "none" };

describe("record synthesis", () => {
  it("builds the minimal record (v + p only)", () => {
    const result = buildDmarcRecord(base);
    expect(result.record).toBe("v=DMARC1; p=none");
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("orders every optional field after the policy", () => {
    const result = buildDmarcRecord({
      policy: "reject",
      subdomainPolicy: "quarantine",
      pct: 50,
      rua: ["mailto:dmarc@x.com", "mailto:reports@y.org"],
      adkim: "s",
      aspf: "r",
      fo: "1:d",
    });
    expect(result.record).toBe(
      "v=DMARC1; p=reject; sp=quarantine; pct=50; rua=mailto:dmarc@x.com,mailto:reports@y.org; adkim=s; aspf=r; fo=1:d",
    );
    expect(result.valid).toBe(true);
  });

  it("keeps pct and rejects an invalid alignment", () => {
    const result = buildDmarcRecord({ ...base, aspf: "strict" as never });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain("aspf");
  });

  it("rejects an unknown policy", () => {
    const result = buildDmarcRecord({ ...base, policy: "block" as never });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain("p must be");
  });
});

describe("pct validation", () => {
  it("accepts the integer bounds 0 and 100", () => {
    expect(buildDmarcRecord({ ...base, pct: 0 }).record).toBe("v=DMARC1; p=none; pct=0");
    expect(buildDmarcRecord({ ...base, pct: 100 }).record).toBe("v=DMARC1; p=none; pct=100");
  });
  it("rejects non-integers and out-of-range values", () => {
    for (const pct of [-1, 101, 12.5, "40%" as never]) {
      const result = buildDmarcRecord({ ...base, pct });
      expect(result.valid, String(pct)).toBe(false);
      expect(result.errors[0], String(pct)).toContain("pct");
    }
  });
  it("warns that pct is meaningless with p=none", () => {
    const result = buildDmarcRecord({ ...base, pct: 50 });
    expect(result.warnings.some((w) => w.includes("p=none"))).toBe(true);
  });
});

describe("rua validation", () => {
  it("accepts single and multiple mailto destinations", () => {
    const result = buildDmarcRecord({
      ...base,
      rua: ["mailto:agg@example.com", "mailto:dmarc@reports.example.net"],
    });
    expect(result.record).toContain("rua=mailto:agg@example.com,mailto:dmarc@reports.example.net");
    expect(result.valid).toBe(true);
  });
  it("rejects non-mailto and malformed URIs", () => {
    for (const uri of ["https://example.com/rua", "dmarc@example.com", "mailto:not-an-address"]) {
      expect(validateRua(uri), uri).not.toBeNull();
    }
    const result = buildDmarcRecord({ ...base, rua: ["http://x.com"] });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain("mailto:");
  });
  it("skips blank lines without error", () => {
    const result = buildDmarcRecord({ ...base, rua: ["", "mailto:a@b.co"] });
    expect(result.valid).toBe(true);
    expect(result.record).toContain("rua=mailto:a@b.co");
  });
});

describe("presets", () => {
  it("fills monitor, quarantine and enforce field sets", () => {
    const monitor = DMARC_PRESETS.find((p) => p.id === "monitor");
    const quarantine = DMARC_PRESETS.find((p) => p.id === "quarantine");
    const enforce = DMARC_PRESETS.find((p) => p.id === "enforce");
    expect(monitor && buildDmarcRecord({ ...base, ...monitor.apply }).record).toBe("v=DMARC1; p=none");
    expect(quarantine && buildDmarcRecord({ ...base, ...quarantine.apply }).record).toBe(
      "v=DMARC1; p=quarantine; pct=100",
    );
    expect(enforce && buildDmarcRecord({ ...base, ...enforce.apply }).record).toBe("v=DMARC1; p=reject");
  });
});

describe("fo validation", () => {
  it("accepts token combinations", () => {
    expect(buildDmarcRecord({ ...base, fo: "1" }).record).toContain("fo=1");
    expect(buildDmarcRecord({ ...base, fo: "0:d:s" }).record).toContain("fo=0:d:s");
  });
  it("rejects unknown tokens", () => {
    const result = buildDmarcRecord({ ...base, fo: "1:x" });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain("fo");
  });
});
