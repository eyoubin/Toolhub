import { describe, expect, it } from "vitest";
import {
  CSV_HEADER,
  MAX_ITEMS,
  MAX_NOTE,
  MAX_TAG,
  MAX_TAGS,
  MAX_TITLE,
  MAX_URL,
  PLATFORM_LABELS,
  STORAGE_KEY,
  createItem,
  exportCsv,
  exportJson,
  filterItems,
  loadVault,
  normalizeTag,
  normalizeTags,
  normalizeVault,
  parseImport,
  platformForUrl,
  sanitizeNote,
  sanitizeTitle,
  saveVault,
  sortItems,
  toggleWatched,
  updateItem,
  validateUrl,
  type StorageLike,
  type VaultData,
  type VaultItem,
} from "../engine";

const NOW = "2026-12-18T12:00:00.000Z";
const LATER = "2026-12-19T08:30:00.000Z";

function makeItem(overrides: Partial<VaultItem> = {}): VaultItem {
  const base: VaultItem = {
    id: "item-1",
    url: "https://example.com/watch",
    platform: "other",
    title: "Example clip",
    note: "",
    tags: [],
    watched: false,
    createdAt: NOW,
    updatedAt: NOW,
    watchedAt: null,
  };
  return { ...base, ...overrides };
}

class MemoryStorage implements StorageLike {
  private readonly map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  keys(): string[] {
    return [...this.map.keys()];
  }
}

function validUrlOfLength(length: number): string {
  const prefix = "https://example.com/";
  return prefix + "a".repeat(length - prefix.length);
}

describe("validateUrl", () => {
  it("trims input and adds https:// to scheme-less links", () => {
    expect(validateUrl("  example.com/watch  ")).toEqual({
      ok: true,
      url: "https://example.com/watch",
    });
    expect(validateUrl("www.youtube.com/watch?v=abc")).toEqual({
      ok: true,
      url: "https://www.youtube.com/watch?v=abc",
    });
  });

  it("keeps http and https links and canonicalizes scheme and host", () => {
    expect(validateUrl("HTTP://Example.COM/Path")).toEqual({
      ok: true,
      url: "http://example.com/Path",
    });
    expect(validateUrl("https://example.com")).toEqual({
      ok: true,
      url: "https://example.com/",
    });
  });

  it("rejects empty input, whitespace and unsupported schemes", () => {
    for (const input of [
      "",
      "   ",
      "javascript:alert(1)",
      "data:text/html,hi",
      "ftp://example.com/file",
      "mailto:someone@example.com",
      "https://exa mple.com",
      "not a url",
      "https://",
    ]) {
      const result = validateUrl(input);
      expect(result.ok, input).toBe(false);
      if (!result.ok) expect(result.message.length).toBeGreaterThan(0);
    }
  });

  it("enforces the 2048 character URL cap", () => {
    expect(validateUrl(validUrlOfLength(MAX_URL)).ok).toBe(true);
    const tooLong = validateUrl(validUrlOfLength(MAX_URL + 1));
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.message).toContain(String(MAX_URL));
  });

  it("enforces the cap after adding a scheme", () => {
    const schemeLess = "example.com/" + "a".repeat(MAX_URL - "example.com/".length);
    expect(validateUrl(schemeLess).ok).toBe(false);
  });
});

describe("platformForUrl", () => {
  it("detects supported platforms by hostname", () => {
    expect(platformForUrl("https://x.com/user/status/1")).toBe("x");
    expect(platformForUrl("https://mobile.twitter.com/user")).toBe("x");
    expect(platformForUrl("https://www.youtube.com/watch?v=1")).toBe("youtube");
    expect(platformForUrl("https://youtu.be/abc")).toBe("youtube");
    expect(platformForUrl("https://www.instagram.com/reel/abc")).toBe("instagram");
    expect(platformForUrl("https://m.facebook.com/watch")).toBe("facebook");
    expect(platformForUrl("https://fb.watch/abc")).toBe("facebook");
    expect(platformForUrl("https://www.tiktok.com/@user/video/1")).toBe("tiktok");
  });

  it("falls back to other for unknown or invalid URLs", () => {
    expect(platformForUrl("https://example.com/x")).toBe("other");
    expect(platformForUrl("https://notx.com/x")).toBe("other");
    expect(platformForUrl("not a url")).toBe("other");
  });

  it("exposes labels for every platform", () => {
    expect(PLATFORM_LABELS).toEqual({
      x: "X",
      youtube: "YouTube",
      instagram: "Instagram",
      facebook: "Facebook",
      tiktok: "TikTok",
      other: "Other",
    });
  });
});

describe("tag normalization", () => {
  it("trims, collapses whitespace and caps a single tag at 32 chars", () => {
    expect(normalizeTag("  watch   later ")).toBe("watch later");
    expect(normalizeTag("   ")).toBe("");
    expect(normalizeTag("a".repeat(40))).toHaveLength(MAX_TAG);
    expect(normalizeTag(`  ${"b".repeat(40)}  `)).toBe("b".repeat(MAX_TAG));
  });

  it("drops empties, dedupes case-insensitively and keeps first casing", () => {
    expect(normalizeTags([" News ", "news", "", "  ", "LATER", "later", "Tips"])).toEqual([
      "News",
      "LATER",
      "Tips",
    ]);
  });

  it("caps the number of tags at 10 and caps each tag", () => {
    const many = Array.from({ length: 15 }, (_, index) => `tag-${index}`);
    expect(normalizeTags(many)).toHaveLength(MAX_TAGS);
    const longTags = normalizeTags(["c".repeat(50), "d".repeat(50)]);
    expect(longTags).toEqual(["c".repeat(MAX_TAG), "d".repeat(MAX_TAG)]);
  });

  it("accepts a comma or semicolon separated string and ignores other types", () => {
    expect(normalizeTags("one, two; TWO, three")).toEqual(["one", "two", "three"]);
    expect(normalizeTags(null)).toEqual([]);
    expect(normalizeTags(undefined)).toEqual([]);
  });
});

describe("title and note sanitization", () => {
  it("trims, collapses controls and whitespace in titles, capping at 200", () => {
    expect(sanitizeTitle("  Hello\u0000\n  world\t!  ")).toBe("Hello world !");
    expect(sanitizeTitle("x".repeat(MAX_TITLE + 30))).toHaveLength(MAX_TITLE);
    expect(sanitizeTitle(undefined)).toBe("");
  });

  it("keeps note line breaks while stripping controls and capping at 1000", () => {
    expect(sanitizeNote("  line one\r\nline two\u0007  \r\n\r\n\r\n\r\nline three  ")).toBe(
      "line one\nline two \n\nline three",
    );
    expect(sanitizeNote("y".repeat(MAX_NOTE + 50))).toHaveLength(MAX_NOTE);
    expect(sanitizeNote(null)).toBe("");
  });
});

describe("createItem", () => {
  it("rejects an invalid URL", () => {
    const result = createItem({ url: "javascript:alert(1)" }, NOW, "id-1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe("Only http and https links are supported.");
  });

  it("creates a deterministic item with injected now and id", () => {
    const result = createItem(
      {
        url: "youtube.com/watch?v=abc",
        title: "  My   video ",
        note: "  watch later  ",
        tags: ["News", "news", "later"],
      },
      NOW,
      "id-1",
    );
    expect(result).toEqual({
      ok: true,
      item: {
        id: "id-1",
        url: "https://youtube.com/watch?v=abc",
        platform: "youtube",
        title: "My video",
        note: "watch later",
        tags: ["News", "later"],
        watched: false,
        createdAt: NOW,
        updatedAt: NOW,
        watchedAt: null,
      },
    });
  });

  it("falls back to hostname plus path when title is empty", () => {
    const withPath = createItem({ url: "https://www.youtube.com/watch?v=abc" }, NOW, "id-1");
    expect(withPath.ok && withPath.item.title).toBe("www.youtube.com/watch");
    const root = createItem({ url: "https://example.com/" }, NOW, "id-2");
    expect(root.ok && root.item.title).toBe("example.com");
  });

  it("applies caps to title, note, tags and generates an id when none is given", () => {
    const result = createItem(
      {
        url: "https://example.com/item",
        title: "t".repeat(MAX_TITLE + 10),
        note: "n".repeat(MAX_NOTE + 10),
        tags: Array.from({ length: 12 }, (_, index) => `tag-${index}`),
      },
      LATER,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.item.title).toHaveLength(MAX_TITLE);
    expect(result.item.note).toHaveLength(MAX_NOTE);
    expect(result.item.tags).toHaveLength(MAX_TAGS);
    expect(result.item.id.length).toBeGreaterThan(0);
    expect(result.item.createdAt).toBe(LATER);
  });
});

describe("updateItem and toggleWatched", () => {
  it("updates fields and timestamps without changing createdAt", () => {
    const original = makeItem();
    const updated = updateItem(
      original,
      {
        title: "  New title ",
        note: "New note",
        tags: ["One", "one", "Two"],
        watched: true,
      },
      LATER,
    );
    expect(updated.title).toBe("New title");
    expect(updated.note).toBe("New note");
    expect(updated.tags).toEqual(["One", "Two"]);
    expect(updated.watched).toBe(true);
    expect(updated.watchedAt).toBe(LATER);
    expect(updated.updatedAt).toBe(LATER);
    expect(updated.createdAt).toBe(NOW);
    expect(original.updatedAt).toBe(NOW);
  });

  it("keeps the existing URL and watchedAt when not patched, and rejects bad URL patches", () => {
    const watched = makeItem({ watched: true, watchedAt: NOW, platform: "other" });
    const kept = updateItem(watched, { title: "Renamed" }, LATER);
    expect(kept.url).toBe(watched.url);
    expect(kept.watchedAt).toBe(NOW);
    expect(kept.watched).toBe(true);

    const badUrl = updateItem(watched, { url: "javascript:alert(1)" }, LATER);
    expect(badUrl.url).toBe(watched.url);
    expect(badUrl.platform).toBe("other");
  });

  it("recomputes platform when the URL changes and falls back on empty title", () => {
    const updated = updateItem(
      makeItem(),
      { url: "https://youtu.be/abc", title: "" },
      LATER,
    );
    expect(updated.url).toBe("https://youtu.be/abc");
    expect(updated.platform).toBe("youtube");
    expect(updated.title).toBe("youtu.be/abc");
  });

  it("toggles watched status and maintains watchedAt timestamps", () => {
    const original = makeItem();
    const on = toggleWatched(original, LATER);
    expect(on.watched).toBe(true);
    expect(on.watchedAt).toBe(LATER);
    expect(on.updatedAt).toBe(LATER);
    expect(on.createdAt).toBe(NOW);

    const off = toggleWatched(on, "2026-12-20T00:00:00.000Z");
    expect(off.watched).toBe(false);
    expect(off.watchedAt).toBeNull();
    expect(off.updatedAt).toBe("2026-12-20T00:00:00.000Z");
  });
});

describe("normalizeVault", () => {
  it("returns an empty vault for malformed input and unsupported versions", () => {
    expect(normalizeVault(null)).toEqual({ version: 1, items: [] });
    expect(normalizeVault("nope")).toEqual({ version: 1, items: [] });
    expect(normalizeVault({ version: 2, items: [] })).toEqual({ version: 1, items: [] });
    expect(normalizeVault({ version: 1, items: "nope" })).toEqual({ version: 1, items: [] });
    expect(normalizeVault({ items: [] })).toEqual({ version: 1, items: [] });
  });

  it("drops invalid items and coerces booleans, strings and timestamps", () => {
    const raw = {
      version: 1,
      items: [
        null,
        "bad",
        { url: "javascript:alert(1)" },
        { title: "no url" },
        {
          id: " kept ",
          url: "example.com/watch",
          title: 123,
          note: 456,
          tags: [" A ", "a", "b"],
          watched: "true",
          createdAt: "2026-12-01T00:00:00.000Z",
          updatedAt: "not-a-date",
          watchedAt: "2026-12-02T00:00:00.000Z",
        },
        {
          url: "https://youtu.be/abc",
          title: "   ",
          watched: 0,
          createdAt: "2026-12-03T00:00:00.000Z",
          watchedAt: "2026-12-04T00:00:00.000Z",
        },
      ],
    };
    const vault = normalizeVault(raw);
    expect(vault.version).toBe(1);
    expect(vault.items).toHaveLength(2);

    const first = vault.items[0];
    expect(first).toEqual({
      id: "kept",
      url: "https://example.com/watch",
      platform: "other",
      title: "123",
      note: "456",
      tags: ["A", "b"],
      watched: true,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
      watchedAt: "2026-12-02T00:00:00.000Z",
    });

    const second = vault.items[1];
    expect(second.id).toContain("20261203");
    expect(second.platform).toBe("youtube");
    expect(second.title).toBe("youtu.be/abc");
    expect(second.watched).toBe(false);
    expect(second.watchedAt).toBeNull();
  });

  it("deduplicates duplicate ids and caps items at 500", () => {
    const items = Array.from({ length: 620 }, (_, index) => ({
      id: index === 0 || index === 1 ? "same" : `id-${index}`,
      url: `https://example.com/item-${index}`,
      createdAt: NOW,
    }));
    const vault = normalizeVault({ version: 1, items });
    expect(vault.items).toHaveLength(MAX_ITEMS);
    expect(vault.items[0].id).toBe("same");
    expect(vault.items[1].id).toBe("same-1");
    expect(new Set(vault.items.map((entry) => entry.id)).size).toBe(MAX_ITEMS);
  });
});

describe("filterItems", () => {
  const items: VaultItem[] = [
    makeItem({ id: "a", title: "Cooking pasta", url: "https://youtube.com/watch?v=1", platform: "youtube", tags: ["Food"], watched: false }),
    makeItem({ id: "b", title: "Travel tips", note: "Pack light", url: "https://instagram.com/reel/2", platform: "instagram", tags: ["Travel"], watched: true }),
    makeItem({ id: "c", title: "Tech news", note: "GPU launch", url: "https://x.com/user/status/3", platform: "x", tags: ["Tech"], watched: false }),
  ];

  it("matches the query case-insensitively over title, note, tags and url", () => {
    expect(filterItems(items, { query: "PASTA" }).map((entry) => entry.id)).toEqual(["a"]);
    expect(filterItems(items, { query: "pack light" }).map((entry) => entry.id)).toEqual(["b"]);
    expect(filterItems(items, { query: "tech" }).map((entry) => entry.id)).toEqual(["c"]);
    expect(filterItems(items, { query: "instagram.com" }).map((entry) => entry.id)).toEqual(["b"]);
    expect(filterItems(items, { query: "  " }).map((entry) => entry.id)).toEqual(["a", "b", "c"]);
  });

  it("filters by platform and status, and combines filters", () => {
    expect(filterItems(items, { platform: "youtube" }).map((entry) => entry.id)).toEqual(["a"]);
    expect(filterItems(items, { platform: "all" }).map((entry) => entry.id)).toEqual(["a", "b", "c"]);
    expect(filterItems(items, { status: "watched" }).map((entry) => entry.id)).toEqual(["b"]);
    expect(filterItems(items, { status: "unread" }).map((entry) => entry.id)).toEqual(["a", "c"]);
    expect(
      filterItems(items, { platform: "x", status: "unread", query: "gpu" }).map((entry) => entry.id),
    ).toEqual(["c"]);
    expect(filterItems(items, { platform: "tiktok" })).toEqual([]);
  });

  it("preserves original order", () => {
    const result = filterItems(items, { status: "all" });
    expect(result).not.toBe(items);
    expect(result.map((entry) => entry.id)).toEqual(["a", "b", "c"]);
  });
});

describe("sortItems", () => {
  it("sorts newest createdAt first and keeps original order for ties", () => {
    const items = [
      makeItem({ id: "old", createdAt: "2026-01-01T00:00:00.000Z" }),
      makeItem({ id: "tie-1", createdAt: "2026-03-01T00:00:00.000Z" }),
      makeItem({ id: "new", createdAt: "2026-05-01T00:00:00.000Z" }),
      makeItem({ id: "tie-2", createdAt: "2026-03-01T00:00:00.000Z" }),
      makeItem({ id: "bad", createdAt: "not-a-date" }),
    ];
    const sorted = sortItems(items);
    expect(sorted.map((entry) => entry.id)).toEqual(["new", "tie-1", "tie-2", "old", "bad"]);
    expect(items.map((entry) => entry.id)).toEqual(["old", "tie-1", "new", "tie-2", "bad"]);
  });
});

describe("CSV export", () => {
  it("returns the header row for an empty list", () => {
    expect(exportCsv([])).toBe(CSV_HEADER);
    expect(CSV_HEADER).toBe(
      "url,platform,title,note,tags,watched,createdAt,watchedAt",
    );
  });

  it("quotes commas, quotes and newlines according to RFC 4180", () => {
    const item = makeItem({
      id: "csv-1",
      url: "https://example.com/watch",
      platform: "youtube",
      title: 'He said "hi", ok',
      note: 'Line 1, with comma\nLine "2"',
      tags: ["news", "later"],
      watched: true,
      createdAt: "2026-01-02T03:04:05.000Z",
      watchedAt: "2026-01-03T04:05:06.000Z",
    });
    const csv = exportCsv([item]);
    const expected = [
      "url,platform,title,note,tags,watched,createdAt,watchedAt",
      'https://example.com/watch,youtube,"He said ""hi"", ok","Line 1, with comma\nLine ""2""",news;later,true,2026-01-02T03:04:05.000Z,2026-01-03T04:05:06.000Z',
    ].join("\r\n");
    expect(csv).toBe(expected);
  });

  it("leaves empty watchedAt unquoted trailing and quotes tags containing commas", () => {
    const item = makeItem({
      tags: ["a,b", "c"],
      watched: false,
      watchedAt: null,
    });
    const rows = exportCsv([item]).split("\r\n");
    expect(rows).toHaveLength(2);
    expect(rows[1].endsWith(",false,2026-12-18T12:00:00.000Z,")).toBe(true);
    expect(rows[1]).toContain('"a,b;c"');
  });
});

describe("JSON export and import round trip", () => {
  it("exports pretty JSON with version 1 and round-trips through parseImport", () => {
    const first = createItem(
      {
        url: "https://www.youtube.com/watch?v=abc",
        title: "Video",
        note: "Watch this",
        tags: ["one", "two"],
      },
      NOW,
      "id-1",
    );
    const second = createItem(
      { url: "https://x.com/user/status/3", title: "Post" },
      LATER,
      "id-2",
    );
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    const watched = toggleWatched(second.item, "2026-12-20T00:00:00.000Z");
    const data: VaultData = { version: 1, items: [first.item, watched] };

    const json = exportJson(data);
    expect(json).toContain("\n  \"version\": 1");
    expect(JSON.parse(json)).toEqual(data);

    const imported = parseImport(json, [], LATER);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.added).toBe(2);
    expect(imported.skipped).toBe(0);
    expect(imported.warnings).toEqual([]);
    expect(imported.items).toEqual([first.item, watched]);
  });

  it("accepts an items array and a bare array and fills defaults", () => {
    const payload = {
      items: [
        {
          url: "example.com/a",
          title: 42,
          watched: "yes",
          tags: "One; one, Two",
        },
      ],
    };
    const fromObject = parseImport(JSON.stringify(payload), [], NOW);
    expect(fromObject.ok).toBe(true);
    if (!fromObject.ok) return;
    expect(fromObject.added).toBe(1);
    expect(fromObject.items[0].url).toBe("https://example.com/a");
    expect(fromObject.items[0].title).toBe("42");
    expect(fromObject.items[0].watched).toBe(true);
    expect(fromObject.items[0].watchedAt).toBe(NOW);
    expect(fromObject.items[0].createdAt).toBe(NOW);
    expect(fromObject.items[0].tags).toEqual(["One", "Two"]);
    expect(fromObject.items[0].id).toContain("20261218");

    const fromArray = parseImport(
      JSON.stringify([{ url: "https://youtu.be/abc", title: "Clip" }]),
      [],
      NOW,
    );
    expect(fromArray.ok).toBe(true);
    if (fromArray.ok) {
      expect(fromArray.added).toBe(1);
      expect(fromArray.items[0].platform).toBe("youtube");
      expect(fromArray.items[0].title).toBe("Clip");
    }
  });
});

describe("parseImport edge cases", () => {
  it("returns an error for empty or non-JSON input and unsupported versions", () => {
    expect(parseImport("", [], NOW)).toEqual({
      ok: false,
      message: "Import file is empty.",
    });
    expect(parseImport("   ", [], NOW)).toEqual({
      ok: false,
      message: "Import file is empty.",
    });
    expect(parseImport("{not json", [], NOW)).toEqual({
      ok: false,
      message: "Import file is not valid JSON.",
    });
    expect(parseImport('{"nope": true}', [], NOW).ok).toBe(false);
    expect(parseImport('{"version": 2, "items": []}', [], NOW).ok).toBe(false);
  });

  it("skips invalid entries with warnings", () => {
    const text = JSON.stringify([
      { url: "https://example.com/ok", title: "OK" },
      { url: "javascript:alert(1)" },
      { title: "missing url" },
      "not an object",
      { url: "https://example.com/ok2" },
    ]);
    const result = parseImport(text, [], NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.added).toBe(2);
    expect(result.skipped).toBe(3);
    expect(result.warnings).toHaveLength(3);
    expect(result.warnings[0]).toContain("Entry 2");
    expect(result.items.map((entry) => entry.url)).toEqual([
      "https://example.com/ok",
      "https://example.com/ok2",
    ]);
  });

  it("dedupes by normalized URL against existing items and within the import", () => {
    const existing = [
      makeItem({ id: "existing", url: "https://example.com/already" }),
    ];
    const text = JSON.stringify([
      { url: "https://example.com/already" },
      { url: "HTTPS://EXAMPLE.COM/fresh" },
      { url: "example.com/fresh" },
      { url: "https://example.com/final" },
      { url: "https://example.com/final" },
    ]);
    const result = parseImport(text, existing, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.added).toBe(2);
    expect(result.skipped).toBe(3);
    expect(result.items.map((entry) => entry.url)).toEqual([
      "https://example.com/fresh",
      "https://example.com/final",
    ]);
    expect(result.warnings.filter((line) => line.includes("duplicate"))).toHaveLength(3);
  });

  it("enforces the 500 item cap with a warning and keeps ids unique", () => {
    const raw = Array.from({ length: 504 }, (_, index) => ({
      url: `https://example.com/item-${index}`,
      id: index < 2 ? "dup-id" : undefined,
    }));
    const result = parseImport(JSON.stringify(raw), [], NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.added).toBe(MAX_ITEMS);
    expect(result.skipped).toBe(4);
    expect(result.items).toHaveLength(MAX_ITEMS);
    expect(result.warnings.some((line) => line.includes("limit"))).toBe(true);
    expect(new Set(result.items.map((entry) => entry.id)).size).toBe(MAX_ITEMS);
    expect(result.items[0].id).toBe("dup-id");
    expect(result.items[1].id).not.toBe("dup-id");
  });

  it("caps imports against the number of existing items", () => {
    const existing = Array.from({ length: MAX_ITEMS - 1 }, (_, index) =>
      makeItem({ id: `existing-${index}`, url: `https://example.com/existing-${index}` }),
    );
    const result = parseImport(
      JSON.stringify([
        { url: "https://example.com/new-1" },
        { url: "https://example.com/new-2" },
      ]),
      existing,
      NOW,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.added).toBe(1);
    expect(result.skipped).toBe(1);
    expect(result.items[0].url).toBe("https://example.com/new-1");
    expect(result.warnings.some((line) => line.includes("Vault limit reached"))).toBe(true);
  });
});

describe("storage wrapper", () => {
  it("returns an empty vault with no warning when the key is missing", () => {
    const storage = new MemoryStorage();
    expect(loadVault(storage)).toEqual({
      data: { version: 1, items: [] },
      warning: null,
    });
    expect(loadVault(null).warning).toBeTruthy();
    expect(loadVault(null).data).toEqual({ version: 1, items: [] });
  });

  it("handles corrupt JSON and wrong shapes with an empty vault and warning", () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, "{broken");
    const corrupt = loadVault(storage);
    expect(corrupt.data).toEqual({ version: 1, items: [] });
    expect(corrupt.warning).toContain("corrupted");

    storage.setItem(STORAGE_KEY, JSON.stringify([{ url: "https://example.com" }]));
    const wrongShape = loadVault(storage);
    expect(wrongShape.data).toEqual({ version: 1, items: [] });
    expect(wrongShape.warning).toBeTruthy();

    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 9, items: [] }));
    expect(loadVault(storage).warning).toBeTruthy();
  });

  it("drops invalid stored items with a warning", () => {
    const storage = new MemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        items: [
          { id: "ok", url: "https://example.com/ok", title: "OK" },
          { url: "javascript:alert(1)" },
        ],
      }),
    );
    const loaded = loadVault(storage);
    expect(loaded.data.items).toHaveLength(1);
    expect(loaded.data.items[0].title).toBe("OK");
    expect(loaded.warning).toBe("1 stored link was skipped while loading.");
  });

  it("saves and loads a round trip under the vault key only", () => {
    const storage = new MemoryStorage();
    const created = createItem(
      { url: "https://example.com/a", title: "A", note: "note", tags: ["t"] },
      NOW,
      "round-1",
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const data: VaultData = { version: 1, items: [toggleWatched(created.item, LATER)] };

    const saved = saveVault(storage, data);
    expect(saved).toEqual({ ok: true });
    expect(storage.keys()).toEqual(["toolhub.link-vault.v1"]);

    const loaded = loadVault(storage);
    expect(loaded.warning).toBeNull();
    expect(loaded.data).toEqual(data);
  });

  it("reports read and write failures without throwing", () => {
    const readFailure: StorageLike = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {},
    };
    const loaded = loadVault(readFailure);
    expect(loaded.data).toEqual({ version: 1, items: [] });
    expect(loaded.warning).toBeTruthy();

    const quotaFailure: StorageLike = {
      getItem() {
        return null;
      },
      setItem() {
        const error = new Error("full");
        error.name = "QuotaExceededError";
        throw error;
      },
    };
    const result = saveVault(quotaFailure, { version: 1, items: [] });
    expect(result.ok).toBe(false);
    expect(result.message).toContain("full");

    const genericFailure: StorageLike = {
      getItem() {
        return null;
      },
      setItem() {
        throw new Error("nope");
      },
    };
    const generic = saveVault(genericFailure, { version: 1, items: [] });
    expect(generic.ok).toBe(false);
    expect(generic.message).toBeTruthy();
    expect(saveVault(null, { version: 1, items: [] }).ok).toBe(false);
  });
});