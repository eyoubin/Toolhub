import { describe, expect, it } from "vitest";
import {
  MAX_PRESETS,
  capPresets,
  createPresetId,
  insertPreset,
  isValidPresetEntry,
  normalizePresetName,
  parsePresets,
  removePreset,
  sanitizeSlug,
  serializePreset,
  storageKeyFor,
  type StoredPreset,
} from "@/components/tools/local-presets";

function makePreset(id: string, createdAt: number, data: unknown = {}): StoredPreset {
  return { id, name: `Preset ${id}`, createdAt, data };
}

describe("storageKeyFor", () => {
  it("uses the toolhub.presets.<slug> scheme", () => {
    expect(storageKeyFor("regex-tester")).toBe("toolhub.presets.regex-tester");
  });

  it("sanitizes unusual slugs", () => {
    expect(sanitizeSlug("Regex Tester!")).toBe("regex-tester-");
    expect(storageKeyFor("")).toBe("toolhub.presets.unknown");
  });
});

describe("normalizePresetName", () => {
  it("trims and collapses whitespace", () => {
    expect(normalizePresetName("  my   preset  ", "Fallback")).toBe("my preset");
  });

  it("falls back on empty or non-string names", () => {
    expect(normalizePresetName("   ", "Fallback")).toBe("Fallback");
    expect(normalizePresetName(undefined, "Fallback")).toBe("Fallback");
  });

  it("caps extremely long names", () => {
    expect(normalizePresetName("x".repeat(100), "Fallback").length).toBeLessThanOrEqual(60);
  });
});

describe("serializePreset / createPresetId", () => {
  it("produces a valid preset with deterministic id fields", () => {
    const preset = serializePreset("Email regex", { pattern: "a" }, 1_700_000_000_000, 3);
    expect(preset.id).toBe(createPresetId(1_700_000_000_000, 3));
    expect(preset.name).toBe("Email regex");
    expect(preset.createdAt).toBe(1_700_000_000_000);
    expect(preset.data).toEqual({ pattern: "a" });
    expect(isValidPresetEntry(preset)).toBe(true);
  });

  it("uses the fallback name when none is given", () => {
    expect(serializePreset("", {}, 1, 7).name).toBe("Preset 7");
  });
});

describe("isValidPresetEntry", () => {
  it("rejects malformed entries", () => {
    expect(isValidPresetEntry(null)).toBe(false);
    expect(isValidPresetEntry("nope")).toBe(false);
    expect(isValidPresetEntry({ id: "", name: "x", createdAt: 1, data: {} })).toBe(false);
    expect(isValidPresetEntry({ id: "a", name: "  ", createdAt: 1, data: {} })).toBe(false);
    expect(isValidPresetEntry({ id: "a", name: "x", createdAt: "y", data: {} })).toBe(false);
    expect(isValidPresetEntry({ id: "a", name: "x", createdAt: 1 })).toBe(false);
    expect(isValidPresetEntry({ id: "a", name: "x", createdAt: 1, data: null })).toBe(false);
  });
});

describe("parsePresets", () => {
  it("returns empty for empty storage", () => {
    expect(parsePresets(null)).toEqual({ presets: [], dropped: 0 });
    expect(parsePresets("")).toEqual({ presets: [], dropped: 0 });
  });

  it("parses a stored array of presets", () => {
    const raw = JSON.stringify([makePreset("a", 1), makePreset("b", 2)]);
    const result = parsePresets(raw);
    expect(result.presets).toHaveLength(2);
    expect(result.dropped).toBe(0);
  });

  it("drops corrupt entries and counts them", () => {
    const raw = JSON.stringify([
      makePreset("a", 1),
      { nope: true },
      "junk",
      { id: "c", name: "ok", createdAt: 3, data: {} },
    ]);
    const result = parsePresets(raw);
    expect(result.presets.map((p) => p.id)).toEqual(["a", "c"]);
    expect(result.dropped).toBe(2);
  });

  it("recovers from unparseable JSON by resetting with a dropped count", () => {
    expect(parsePresets("{not json")).toEqual({ presets: [], dropped: 1 });
    expect(parsePresets("\"just a string\"")).toEqual({ presets: [], dropped: 1 });
  });
});

describe("capPresets", () => {
  it("keeps the list untouched under the cap", () => {
    const list = [makePreset("a", 1), makePreset("b", 2)];
    expect(capPresets(list)).toEqual({ presets: list, evicted: 0 });
  });

  it("evicts the oldest (tail) entries over the cap of 20", () => {
    const list = Array.from({ length: MAX_PRESETS + 3 }, (_, i) =>
      makePreset(`p${i}`, i),
    );
    const result = capPresets(list);
    expect(result.evicted).toBe(3);
    expect(result.presets).toHaveLength(MAX_PRESETS);
    expect(result.presets.map((p) => p.id)).toEqual(
      Array.from({ length: MAX_PRESETS }, (_, i) => `p${i}`),
    );
  });

  it("honours a custom cap", () => {
    const list = [makePreset("a", 1), makePreset("b", 2), makePreset("c", 3)];
    const result = capPresets(list, 2);
    expect(result.evicted).toBe(1);
    expect(result.presets.map((p) => p.id)).toEqual(["a", "b"]);
  });
});

describe("insertPreset", () => {
  it("prepends the new preset (newest first)", () => {
    const result = insertPreset([makePreset("a", 1)], makePreset("b", 2));
    expect(result.presets.map((p) => p.id)).toEqual(["b", "a"]);
    expect(result.evicted).toBe(0);
  });

  it("replaces a preset with the same id instead of duplicating", () => {
    const result = insertPreset(
      [makePreset("a", 1), makePreset("b", 2)],
      makePreset("a", 3),
    );
    expect(result.presets.map((p) => p.id)).toEqual(["a", "b"]);
    expect(result.presets).toHaveLength(2);
  });

  it("evicts the oldest when over the cap", () => {
    const list = Array.from({ length: MAX_PRESETS }, (_, i) => makePreset(`p${i}`, i));
    const result = insertPreset(list, makePreset("new", 999));
    expect(result.evicted).toBe(1);
    expect(result.presets).toHaveLength(MAX_PRESETS);
    expect(result.presets[0].id).toBe("new");
    expect(result.presets.at(-1)?.id).toBe(`p${MAX_PRESETS - 2}`);
  });
});

describe("removePreset", () => {
  it("removes only the matching id", () => {
    const list = [makePreset("a", 1), makePreset("b", 2)];
    expect(removePreset(list, "a").map((p) => p.id)).toEqual(["b"]);
    expect(removePreset(list, "missing")).toHaveLength(2);
  });
});
