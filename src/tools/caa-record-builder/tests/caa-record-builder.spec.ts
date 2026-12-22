import { describe, expect, it } from "vitest";
import {
  buildCaaRecords,
  CAA_PRESETS,
  caaRowsToCsv,
  validateCaaFlags,
  validateCaaTag,
  validateIodefValue,
  validateIssueValue,
  type CaaRecordDraft,
} from "../engine/build";

function build(records: CaaRecordDraft[], domain = "example.com") {
  return buildCaaRecords({ domain, records });
}

describe("record synthesis", () => {
  it("builds an issue record with normalized owner and BIND quoting", () => {
    const result = buildCaaRecords({
      domain: "Example.COM.",
      records: [{ tag: "issue", flags: 0, value: "letsencrypt.org" }],
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.records).toHaveLength(1);
    expect(result.records[0]?.line).toBe('example.com. IN CAA 0 issue "letsencrypt.org"');
    expect(result.zone).toBe(
      '; CAA records for example.com\nexample.com. IN CAA 0 issue "letsencrypt.org"',
    );
    expect(result.table[0]).toEqual({
      name: "example.com.",
      type: "CAA",
      flags: 0,
      tag: "issue",
      value: "letsencrypt.org",
    });
  });

  it("keeps issue parameters such as accounturi and validationmethods", () => {
    const value =
      "letsencrypt.org; accounturi=https://acme-v02.api.letsencrypt.org/acct/123; validationmethods=dns-01";
    const result = build([{ tag: "issue", flags: 0, value }]);
    expect(result.valid).toBe(true);
    expect(result.records[0]?.value).toBe(value);
    expect(result.records[0]?.line).toContain(`issue "${value}"`);
  });

  it("builds a critical issuewild record", () => {
    const result = build([{ tag: "issuewild", flags: 128, value: "sectigo.com" }]);
    expect(result.valid).toBe(true);
    expect(result.records[0]?.line).toBe(
      'example.com. IN CAA 128 issuewild "sectigo.com"',
    );
  });

  it("builds iodef records for mailto and https destinations", () => {
    const mailto = build([
      { tag: "iodef", flags: 0, value: "mailto:security@example.com" },
    ]);
    const https = build([
      { tag: "iodef", flags: 0, value: "https://example.com/caa-report" },
    ]);
    expect(mailto.valid).toBe(true);
    expect(mailto.records[0]?.line).toBe(
      'example.com. IN CAA 0 iodef "mailto:security@example.com"',
    );
    expect(https.valid).toBe(true);
    expect(https.records[0]?.line).toBe(
      'example.com. IN CAA 0 iodef "https://example.com/caa-report"',
    );
  });

  it("allows a whole record set to be copied with copyAll", () => {
    const result = buildCaaRecords({
      domain: "example.com",
      records: [
        { tag: "issue", flags: 0, value: "letsencrypt.org" },
        { tag: "iodef", flags: 0, value: "mailto:security@example.com" },
      ],
      includeComment: false,
    });
    expect(result.copyAll).toBe(result.zoneLines.join("\n"));
    expect(result.zone).not.toContain("; CAA records");
    expect(result.zoneLines).toHaveLength(2);
  });
});

describe("provider presets", () => {
  it("lists the editorial CA identifiers with documentation names", () => {
    expect(CAA_PRESETS.map((preset) => preset.value)).toEqual([
      "letsencrypt.org",
      "digicert.com",
      "sectigo.com",
      "pki.goog",
      "amazon.com",
      "ssl.com",
      "zerossl.com",
      "buypass.com",
    ]);
    expect(CAA_PRESETS.find((preset) => preset.id === "letsencrypt")?.provider).toBe(
      "Let's Encrypt",
    );
    expect(CAA_PRESETS.find((preset) => preset.id === "google")?.provider).toBe(
      "Google Trust Services",
    );
    expect(CAA_PRESETS.find((preset) => preset.id === "amazon")?.provider).toBe("Amazon");
  });

  it("resolves every preset to a valid issue record", () => {
    for (const preset of CAA_PRESETS) {
      const result = build([{ tag: preset.tag, flags: 0, value: preset.value }]);
      expect(result.valid, preset.id).toBe(true);
      expect(result.records[0]?.tag, preset.id).toBe("issue");
      expect(result.records[0]?.value, preset.id).toBe(preset.value);
      expect(result.records[0]?.line, preset.id).toContain(`issue "${preset.value}"`);
    }
  });
});

describe("flag validation", () => {
  it("accepts 0 and 128 without warnings", () => {
    for (const flags of [0, 128]) {
      const check = validateCaaFlags(flags);
      expect(check.error).toBeNull();
      expect(check.warning).toBeNull();
    }
  });

  it("warns on other in-range values but still emits the record", () => {
    for (const flags of [1, 64, 255]) {
      const check = validateCaaFlags(flags);
      expect(check.error).toBeNull();
      expect(check.warning).toContain("RFC 8659");
    }
    const result = build([{ tag: "issue", flags: 1, value: "letsencrypt.org" }]);
    expect(result.valid).toBe(true);
    expect(result.records).toHaveLength(1);
    expect(result.warnings.some((warning) => warning.includes("Flags value 1"))).toBe(true);
  });

  it("rejects non-integers and values outside 0-255", () => {
    for (const flags of [-1, 256, 12.5, Number.NaN]) {
      const check = validateCaaFlags(flags);
      expect(check.error, String(flags)).toContain("integer from 0 to 255");
      const result = build([{ tag: "issue", flags, value: "letsencrypt.org" }]);
      expect(result.valid, String(flags)).toBe(false);
      expect(result.records).toHaveLength(0);
    }
  });
});

describe("wildcard and report-only policy notes", () => {
  it("explains wildcard fallback when issuewild is absent", () => {
    const result = build([{ tag: "issue", flags: 0, value: "letsencrypt.org" }]);
    expect(result.valid).toBe(true);
    expect(result.notes.some((note) => note.includes("No issuewild record"))).toBe(true);
    expect(result.notes.some((note) => note.includes("falls back to the issue policy"))).toBe(
      true,
    );
  });

  it("omits the fallback note when issuewild is present", () => {
    const result = build([
      { tag: "issue", flags: 0, value: "letsencrypt.org" },
      { tag: "issuewild", flags: 0, value: "letsencrypt.org" },
    ]);
    expect(result.notes.some((note) => note.includes("No issuewild record"))).toBe(false);
  });

  it("warns when iodef exists without any issue or issuewild policy", () => {
    const result = build([
      { tag: "iodef", flags: 0, value: "mailto:security@example.com" },
    ]);
    expect(result.valid).toBe(true);
    expect(result.warnings.some((warning) => warning.includes("only receives CAA reports"))).toBe(
      true,
    );
    expect(result.notes.some((note) => note.includes("No issuewild record"))).toBe(false);
  });
});

describe("issue value semantics", () => {
  it("treats an empty issue value as no CA may issue", () => {
    const result = build([{ tag: "issue", flags: 0, value: "" }]);
    expect(result.valid).toBe(true);
    expect(result.records[0]?.line).toBe('example.com. IN CAA 0 issue ""');
    expect(result.notes.some((note) => note.includes("no CA may issue"))).toBe(true);
  });

  it("accepts loose domain identifiers and rejects malformed ones", () => {
    expect(validateIssueValue("ca.example.com")).toEqual([]);
    expect(validateIssueValue("ca-eu.example.com")).toEqual([]);
    expect(validateIssueValue("https://letsencrypt.org")[0]).toContain(
      "not a valid CA domain identifier",
    );
    expect(validateIssueValue("not a domain")[0]).toContain("not a valid CA domain identifier");
    expect(validateIssueValue("-bad.example")[0]).toContain("not a valid CA domain identifier");
  });

  it("requires parameters to be key=value pairs with values", () => {
    expect(validateIssueValue("letsencrypt.org; accounturi")).toContain(
      'Parameter "accounturi" must be a key=value pair.',
    );
    expect(validateIssueValue("letsencrypt.org; accounturi=")).toContain(
      'Parameter "accounturi" needs a value after \'=\'.',
    );
    expect(validateIssueValue("; accounturi=abc")).toContain(
      "CA domain identifier is missing before the ';' parameters.",
    );
  });
});

describe("iodef URL validation", () => {
  it("accepts mailto and https and rejects other or malformed URLs", () => {
    expect(validateIodefValue("mailto:security@example.com")).toEqual([]);
    expect(validateIodefValue("https://example.com/report")).toEqual([]);
    expect(validateIodefValue("http://example.com/report")[0]).toContain(
      "must start with mailto: or https://",
    );
    expect(validateIodefValue("mailto:")[0]).toContain("not a valid mailto:");
    expect(validateIodefValue("https://")[0]).toContain("not a valid https://");
    expect(validateIodefValue("ftp://example.com/caa")[0]).toContain(
      "must start with mailto: or https://",
    );
    expect(validateIodefValue("")[0]).toContain("needs a mailto: or https:// URL");
  });
});

describe("custom tags", () => {
  it("accepts 1-15 alphanumeric characters and normalizes case", () => {
    expect(validateCaaTag("issue")).toBeNull();
    expect(validateCaaTag("myCA123")).toBeNull();
    expect(validateCaaTag("a")).toBeNull();
    const result = build([{ tag: "MyCA", flags: 0, value: "opaque" }]);
    expect(result.valid).toBe(true);
    expect(result.records[0]?.tag).toBe("myca");
    expect(result.records[0]?.line).toBe('example.com. IN CAA 0 myca "opaque"');
    expect(result.notes.some((note) => note.includes("custom tag"))).toBe(true);
  });

  it("rejects punctuation, spaces, empty, and over-length tokens", () => {
    for (const tag of ["", "bad-tag", "has space", "under_score", "a".repeat(16)]) {
      expect(validateCaaTag(tag), tag).not.toBeNull();
    }
    const result = build([{ tag: "bad-tag", flags: 0, value: "x" }]);
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain("1-15 ASCII letters or digits");
  });
});

describe("deduplication", () => {
  it("keeps the first record and removes exact duplicates", () => {
    const result = build([
      { tag: "issue", flags: 0, value: "letsencrypt.org" },
      { tag: "issue", flags: 0, value: "letsencrypt.org" },
      { tag: "issue", flags: 0, value: "letsencrypt.org" },
      { tag: "issuewild", flags: 0, value: "letsencrypt.org" },
    ]);
    expect(result.valid).toBe(true);
    expect(result.records).toHaveLength(2);
    expect(result.duplicates).toHaveLength(2);
    expect(result.warnings.some((warning) => warning.includes("Removed 2 duplicate records"))).toBe(
      true,
    );
  });

  it("does not treat different flags or values as duplicates", () => {
    const result = build([
      { tag: "issue", flags: 0, value: "letsencrypt.org" },
      { tag: "issue", flags: 128, value: "letsencrypt.org" },
      { tag: "issue", flags: 0, value: "sectigo.com" },
    ]);
    expect(result.records).toHaveLength(3);
    expect(result.duplicates).toHaveLength(0);
  });
});

describe("zone formatting and table output", () => {
  it("renders BIND-style lines with optional comment", () => {
    const result = buildCaaRecords({
      domain: "example.com",
      includeComment: true,
      records: [
        { tag: "issue", flags: 0, value: "letsencrypt.org" },
        { tag: "iodef", flags: 128, value: "https://example.com/report" },
      ],
    });
    expect(result.zoneLines).toEqual([
      'example.com. IN CAA 0 issue "letsencrypt.org"',
      'example.com. IN CAA 128 iodef "https://example.com/report"',
    ]);
    expect(result.zone.startsWith("; CAA records for example.com\n")).toBe(true);
  });

  it("escapes backslashes and quotes in zone values", () => {
    const result = build([{ tag: "custom", flags: 0, value: 'a"b\\c' }]);
    expect(result.records[0]?.line).toBe(
      'example.com. IN CAA 0 custom "a\\"b\\\\c"',
    );
  });

  it("produces a generic table and CSV export", () => {
    const result = build([{ tag: "issue", flags: 0, value: "letsencrypt.org" }]);
    expect(result.table[0]?.name).toBe("example.com.");
    expect(result.table[0]?.type).toBe("CAA");
    const csv = caaRowsToCsv(result.table);
    expect(csv.split("\n")[0]).toBe("name,type,flags,tag,value");
    expect(csv.split("\n")[1]).toBe("example.com.,CAA,0,issue,letsencrypt.org");
  });
});

