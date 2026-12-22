import { describe, expect, it } from "vitest";
import {
  buildListUnsubscribe,
  checkUnsubscribeUri,
  ONE_CLICK_HEADER_VALUE,
} from "../engine/build";

describe("header synthesis", () => {
  it("joins mailto-only URIs angle-bracketed and comma-separated, without the Post header", () => {
    const result = buildListUnsubscribe([
      "mailto:unsub@example.com",
      "mailto:lists@example.org",
    ]);
    expect(result.listUnsubscribe).toBe("<mailto:unsub@example.com>, <mailto:lists@example.org>");
    expect(result.listUnsubscribePost).toBeNull();
    expect(result.httpsCount).toBe(0);
  });

  it("joins https-only URIs and emits the Post header", () => {
    const result = buildListUnsubscribe([
      "https://example.com/unsubscribe?u=1",
      "https://example.org/optout",
    ]);
    expect(result.listUnsubscribe).toBe(
      "<https://example.com/unsubscribe?u=1>, <https://example.org/optout>",
    );
    expect(result.listUnsubscribePost).toBe(ONE_CLICK_HEADER_VALUE);
  });

  it("keeps the caller's URI order in the joined value (mixed kinds)", () => {
    const result = buildListUnsubscribe([
      "https://example.com/one",
      "mailto:two@example.com",
      "http://legacy.example.net/out",
    ]);
    expect(result.listUnsubscribe).toBe(
      "<https://example.com/one>, <mailto:two@example.com>, <http://legacy.example.net/out>",
    );
    expect(result.listUnsubscribePost).toBe(ONE_CLICK_HEADER_VALUE);
    expect(result.httpCount).toBe(1);
  });
});

describe("one-click presence rules", () => {
  it("emits the Post header when at least one https URI exists", () => {
    const result = buildListUnsubscribe(["mailto:a@b.co", "https://c.de/out"]);
    expect(result.listUnsubscribePost).toBe("List-Unsubscribe=One-Click");
  });
  it("omits it for mailto-only and for http-only input", () => {
    expect(buildListUnsubscribe(["mailto:a@b.co"]).listUnsubscribePost).toBeNull();
    expect(buildListUnsubscribe(["http://c.de/out"]).listUnsubscribePost).toBeNull();
  });
});

describe("http warning state", () => {
  it("warns that one-click requires https", () => {
    const result = buildListUnsubscribe(["http://example.com/unsub"]);
    expect(result.checks[0]?.kind).toBe("http");
    expect(result.warnings.some((w) => w.includes("https://"))).toBe(true);
  });
  it("warns mailto-only cannot one-click and that endpoints are unverified", () => {
    const result = buildListUnsubscribe(["mailto:unsub@lists.example.com"]);
    expect(result.warnings.some((w) => w.includes("cannot do one-click"))).toBe(true);
    expect(result.warnings.some((w) => w.includes("cannot verify"))).toBe(true);
  });
});

describe("malformed URI rejection", () => {
  it("rejects junk entries with reasons", () => {
    for (const uri of ["plain-address@example.com", "mailto:nope", "ftp://x.com/out", "not a uri", ""]) {
      const check = checkUnsubscribeUri(uri);
      expect(check.kind, uri).toBe("invalid");
      expect(check.reason.length, uri).toBeGreaterThan(0);
    }
    const result = buildListUnsubscribe(["example.com"]);
    expect(result.errors.length).toBe(1);
    expect(result.listUnsubscribe).toBe("");
  });
  it("accepts mailto with query parameters", () => {
    expect(checkUnsubscribeUri("mailto:unsub@example.com?subject=unsubscribe").kind).toBe("mailto");
  });
});
