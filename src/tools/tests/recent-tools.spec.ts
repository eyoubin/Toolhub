import { describe, expect, it } from "vitest";
import {
  RECENT_TOOLS_CAP,
  parseRecentTools,
  recordRecentToolVisit,
  serializeRecentTools,
} from "@/lib/recent-tools";

describe("parseRecentTools", () => {
  it("returns an empty list for missing, malformed, or non-array payloads", () => {
    expect(parseRecentTools(null)).toEqual([]);
    expect(parseRecentTools(undefined)).toEqual([]);
    expect(parseRecentTools("")).toEqual([]);
    expect(parseRecentTools("not json {")).toEqual([]);
    expect(parseRecentTools('{"slug":"json-formatter"}')).toEqual([]);
    expect(parseRecentTools("[]")).toEqual([]);
  });

  it("drops malformed entries and keeps valid ones", () => {
    const raw = JSON.stringify([
      { slug: "json-formatter", visitedAt: 10 },
      { slug: "", visitedAt: 11 },
      { slug: "regex-tester" },
      null,
      42,
      { slug: "dns-lookup", visitedAt: Number.NaN },
    ]);
    expect(parseRecentTools(raw)).toEqual([
      { slug: "json-formatter", visitedAt: 10 },
    ]);
  });

  it("dedupes by slug keeping the most recent visit and sorts newest first", () => {
    const raw = JSON.stringify([
      { slug: "json-formatter", visitedAt: 10 },
      { slug: "regex-tester", visitedAt: 30 },
      { slug: "json-formatter", visitedAt: 20 },
    ]);
    expect(parseRecentTools(raw)).toEqual([
      { slug: "regex-tester", visitedAt: 30 },
      { slug: "json-formatter", visitedAt: 20 },
    ]);
  });

  it("caps the list at six entries", () => {
    const raw = JSON.stringify(
      Array.from({ length: 10 }, (_, index) => ({
        slug: `tool-${index}`,
        visitedAt: index,
      })),
    );
    const parsed = parseRecentTools(raw);
    expect(parsed).toHaveLength(RECENT_TOOLS_CAP);
    expect(parsed[0]).toEqual({ slug: "tool-9", visitedAt: 9 });
    expect(parsed[RECENT_TOOLS_CAP - 1]).toEqual({
      slug: "tool-4",
      visitedAt: 4,
    });
  });
});

describe("recordRecentToolVisit", () => {
  it("moves an existing slug to the front instead of duplicating it", () => {
    const entries = [
      { slug: "a", visitedAt: 1 },
      { slug: "b", visitedAt: 2 },
    ];
    const next = recordRecentToolVisit(entries, "a", 3);
    expect(next.map(({ slug }) => slug)).toEqual(["a", "b"]);
    expect(next[0]).toEqual({ slug: "a", visitedAt: 3 });
  });

  it("caps recorded visits at six, evicting the oldest", () => {
    let entries = Array.from({ length: RECENT_TOOLS_CAP }, (_, index) => ({
      slug: `tool-${index}`,
      visitedAt: index,
    }));
    entries = recordRecentToolVisit(entries, "tool-new", 100);
    expect(entries).toHaveLength(RECENT_TOOLS_CAP);
    expect(entries[0]?.slug).toBe("tool-new");
    expect(entries.some(({ slug }) => slug === "tool-5")).toBe(false);
    expect(entries.some(({ slug }) => slug === "tool-0")).toBe(true);
  });
});

describe("serializeRecentTools", () => {
  it("round-trips through parseRecentTools", () => {
    const entries = [
      { slug: "json-formatter", visitedAt: 5 },
      { slug: "dns-lookup", visitedAt: 2 },
    ];
    expect(parseRecentTools(serializeRecentTools(entries))).toEqual(entries);
  });
});
