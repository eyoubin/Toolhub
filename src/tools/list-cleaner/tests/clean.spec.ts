import { describe, expect, it } from "vitest";
import {
  checkEmail,
  cleanLines,
  DEFAULT_CLEAN_OPTIONS,
  extractDomains,
  extractEmails,
  extractUrls,
  normalizeGmail,
  toCrlfList,
  toQuotedCsv,
  validateEmails,
} from "../engine/clean";

describe("cleanLines", () => {
  it("trims, drops empties and dedupes case-insensitively", () => {
    const result = cleanLines(
      ["  a@x.com ", "A@X.COM", "", "   ", "b@x.com"],
      DEFAULT_CLEAN_OPTIONS,
    );
    expect(result.lines).toEqual(["a@x.com", "b@x.com"]);
    expect(result.removedDuplicates).toBe(1);
    expect(result.removedEmpty).toBe(2);
    expect(result.inputCount).toBe(5);
  });
  it("sorts ascending and by length", () => {
    expect(cleanLines(["c", "a", "b"], { ...DEFAULT_CLEAN_OPTIONS, sort: "asc" }).lines).toEqual(["a", "b", "c"]);
    expect(cleanLines(["ccc", "a", "bb"], { ...DEFAULT_CLEAN_OPTIONS, sort: "length" }).lines).toEqual(["a", "bb", "ccc"]);
  });
  it("keeps order by default and can disable dedupe", () => {
    const kept = cleanLines(["b", "a", "b"], { ...DEFAULT_CLEAN_OPTIONS, dedupe: false });
    expect(kept.lines).toEqual(["b", "a", "b"]);
    expect(kept.removedDuplicates).toBe(0);
  });
});

describe("extraction", () => {
  const messy =
    "Mail anika@example.com or sales+eu@shop.nl (cc: bad@@x). " +
    "See https://example.com/promo?x=1 and http://www.shop.nl/x. Visit shop.nl too.";
  it("pulls emails out of prose", () => {
    const emails = extractEmails(messy);
    expect(emails).toContain("anika@example.com");
    expect(emails).toContain("sales+eu@shop.nl");
    expect(emails.some((e) => e.includes("@@"))).toBe(false);
  });
  it("pulls urls and their hostnames", () => {
    expect(extractUrls(messy)).toEqual([
      "https://example.com/promo?x=1",
      "http://www.shop.nl/x",
    ]);
    expect(extractDomains(messy)).toContain("example.com");
    expect(extractDomains(messy)).toContain("shop.nl");
  });
});

describe("email syntax check", () => {
  it("accepts ordinary addresses", () => {
    for (const address of [
      "a@b.co",
      "anika.jansen@example.com",
      "sales+eu@shop.nl",
      "first.last_99@mail.example.org",
      "x@y.io",
    ]) {
      expect(checkEmail(address).valid).toBe(true);
    }
  });
  it("rejects malformed addresses with a reason", () => {
    const cases = [
      "",
      "plain",
      "a@",
      "@b.co",
      "a b@x.com",
      "a@b@c.com",
      ".a@b.co",
      "a.@b.co",
      "a..b@x.co",
      "a@-bad.com",
      "a@bad-.com",
      "a@b..co",
      "a@b.123",
      "a@b.c",
    ];
    for (const address of cases) {
      const check = checkEmail(address);
      expect(check.valid).toBe(false);
      expect(check.reason.length).toBeGreaterThan(0);
    }
  });
  it("flags whitespace, missing local part and multi-@", () => {
    expect(checkEmail(" an ika@x.com").reason).toBe("contains whitespace");
    expect(checkEmail("@x.com").reason).toBe("missing local part");
    expect(checkEmail("a@b@c.com").reason).toBe("more than one @");
  });
});

describe("validateEmails", () => {
  it("partitions valid, invalid and duplicates", () => {
    const result = validateEmails([
      "ok@example.com",
      "OK@example.com ",
      "bad@@x",
      "ok2@example.com",
    ]);
    expect(result.valid).toEqual(["ok@example.com", "ok2@example.com"]);
    expect(result.duplicates).toBe(1);
    expect(result.invalid).toHaveLength(1);
    expect(result.total).toBe(4);
  });
});

describe("gmail normalizer", () => {
  it("collapses dots, +tags and googlemail", () => {
    expect(normalizeGmail("an.ika+x@gmail.com")).toBe("anika@gmail.com");
    expect(normalizeGmail("anika+x@googlemail.com")).toBe("anika@gmail.com");
    expect(normalizeGmail("anika@example.com")).toBe("anika@example.com");
  });
});

describe("serializers", () => {
  it("joins with newlines and CRLF", () => {
    expect(toCrlfList(["a", "b"])).toBe("a\r\nb");
  });
  it("quotes for csv", () => {
    expect(toQuotedCsv(['a"b', "c"])).toBe('"a""b"\n"c"');
  });
});
