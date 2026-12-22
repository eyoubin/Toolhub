import { describe, expect, it } from "vitest";
import {
  cleanUrl,
  cleanUrlList,
  csvEscapeField,
  DEFAULT_TRACKERS,
  parseNameList,
  parseUrlList,
  toCleanedList,
  toCsvReport,
  type UrlCleanResult,
} from "../engine/strip";

describe("parseUrlList", () => {
  it("splits pasted lists on newlines, commas and whitespace while keeping order", () => {
    const input = [
      "https://a.test/?utm_source=one, https://b.test/?id=2",
      "https://a.test/?utm_source=one   https://c.test/",
    ].join("\n");
    expect(parseUrlList(input)).toEqual([
      "https://a.test/?utm_source=one",
      "https://b.test/?id=2",
      "https://a.test/?utm_source=one",
      "https://c.test/",
    ]);
  });

  it("parses and dedupes parameter-name lists case-insensitively", () => {
    expect(parseNameList("utm_source, FBCLID\nutm_source fbclid affiliate")).toEqual([
      "utm_source",
      "FBCLID",
      "affiliate",
    ]);
  });
});

describe("cleanUrl", () => {
  it("removes utm_* parameters and keeps the remaining order", () => {
    const result = cleanUrl(
      "https://shop.example/p?id=7&utm_source=newsletter&utm_medium=email&fbclid=abc",
    );
    expect(result.status).toBe("cleaned");
    expect(result.cleaned).toBe("https://shop.example/p?id=7");
    expect(result.removed).toEqual([
      { key: "utm_source", value: "newsletter" },
      { key: "utm_medium", value: "email" },
      { key: "fbclid", value: "abc" },
    ]);
    expect(result.kept).toEqual([{ key: "id", value: "7" }]);
  });

  it("removes every documented default tracker", () => {
    const query = DEFAULT_TRACKERS.map((name, index) => `${name}=v${index}`).join("&");
    const result = cleanUrl(`https://example.com/path?${query}&keep=1`);
    expect(result.cleaned).toBe("https://example.com/path?keep=1");
    expect(result.removed.map((param) => param.key)).toEqual([...DEFAULT_TRACKERS]);
  });

  it("matches mixed-case parameter names case-insensitively", () => {
    const result = cleanUrl(
      "https://example.com/?UTM_Source=a&FbClId=b&HsCtAtRaCkInG=c&ok=1",
    );
    expect(result.cleaned).toBe("https://example.com/?ok=1");
    expect(result.removed.map((param) => param.key)).toEqual([
      "UTM_Source",
      "FbClId",
      "HsCtAtRaCkInG",
    ]);
  });

  it("lets the whitelist win over defaults and the custom strip list", () => {
    const result = cleanUrl(
      "https://example.com/?utm_source=partner&fbclid=x&campaign=y&id=1",
      {
        whitelist: ["utm_source", "FBCLID", "campaign"],
        customStrip: ["campaign"],
      },
    );
    expect(result.cleaned).toBe(
      "https://example.com/?utm_source=partner&fbclid=x&campaign=y&id=1",
    );
    expect(result.removed).toEqual([]);
    expect(result.status).toBe("unchanged");
  });

  it("strips custom parameters beyond the defaults", () => {
    const result = cleanUrl("https://example.com/?affiliate=abc&id=2", {
      customStrip: ["affiliate"],
    });
    expect(result.cleaned).toBe("https://example.com/?id=2");
    expect(result.removed).toEqual([{ key: "affiliate", value: "abc" }]);
  });

  it("preserves fragments, percent-encoding and plus signs exactly", () => {
    const result = cleanUrl(
      "https://example.com/p?utm_source=a&id=x%2Fy+z&token=a%2fb#details?utm_medium=b",
    );
    expect(result.cleaned).toBe(
      "https://example.com/p?id=x%2Fy+z&token=a%2fb#details?utm_medium=b",
    );
  });

  it("drops a dangling question mark when only trackers are removed", () => {
    expect(cleanUrl("https://example.com/path?utm_source=x").cleaned).toBe(
      "https://example.com/path",
    );
  });

  it("keeps empty-value parameters, but removes matched empty or bare keys", () => {
    const result = cleanUrl("https://example.com/?id=&utm_medium=&fbclid&keep");
    expect(result.cleaned).toBe("https://example.com/?id=&keep");
    expect(result.removed).toEqual([
      { key: "utm_medium", value: "" },
      { key: "fbclid", value: "" },
    ]);
    expect(result.kept).toEqual([
      { key: "id", value: "" },
      { key: "keep", value: "" },
    ]);
  });

  it("preserves invalid and relative URLs unchanged and flags them", () => {
    for (const original of ["/relative/path?utm_source=x", "not-a-url", "example.com/path"]) {
      const result = cleanUrl(original);
      expect(result.status).toBe("invalid");
      expect(result.cleaned).toBe(original);
      expect(result.removed).toEqual([]);
      expect(result.kept).toEqual([]);
      expect(result.note.length).toBeGreaterThan(0);
    }
  });
});

describe("cleanUrlList", () => {
  it("counts total, changed, unchanged and invalid entries and keeps duplicates in order", () => {
    const batch = cleanUrlList(
      [
        "https://a.test/?utm_source=x",
        "https://a.test/?utm_source=x",
        "https://b.test/?id=1",
        "/relative",
      ].join("\n"),
    );
    expect(batch.counts).toEqual({ total: 4, changed: 2, unchanged: 1, invalid: 1 });
    expect(batch.warnings).toHaveLength(1);
    expect(batch.warnings[0]).toContain("/relative");
    expect(batch.results.map((result) => result.cleaned)).toEqual([
      "https://a.test/",
      "https://a.test/",
      "https://b.test/?id=1",
      "/relative",
    ]);
    expect(toCleanedList(batch.results)).toBe(
      "https://a.test/\nhttps://a.test/\nhttps://b.test/?id=1\n/relative",
    );
  });
});

describe("CSV report", () => {
  it("quotes commas, quotes and newlines per RFC-4180", () => {
    const result: UrlCleanResult = {
      original: 'https://x.test/?text=a,b&quote="q"',
      cleaned: 'https://x.test/?text=a,b&quote="q"',
      removed: [{ key: "utm_source", value: 'a,b"c' }],
      kept: [{ key: "text", value: "a,b" }],
      status: "cleaned",
      note: "Removed 1 tracking parameter.",
    };
    const csv = toCsvReport([result]);
    const [header, row] = csv.split("\r\n");
    expect(header).toBe(
      "original,cleaned,status,removed_keys,removed_params,kept_params,note",
    );
    expect(row).toContain('"https://x.test/?text=a,b&quote=""q"""');
    expect(row).toContain('"utm_source=a,b""c"');
    expect(row).toContain('"text=a,b"');
    expect(csvEscapeField("plain")).toBe("plain");
    expect(csvEscapeField("a\r\nb")).toBe('"a\r\nb"');
  });
});