export const MAX_PRESETS = 20;
export const PRESETS_KEY_PREFIX = "toolhub.presets.";
export const MAX_NAME_LENGTH = 60;

export interface StoredPreset {
  id: string;
  name: string;
  createdAt: number;
  data: unknown;
}

export function storageKeyFor(toolSlug: string): string {
  return PRESETS_KEY_PREFIX + sanitizeSlug(toolSlug);
}

export function sanitizeSlug(toolSlug: string): string {
  const slug = toolSlug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  return slug === "" ? "unknown" : slug;
}

export function normalizePresetName(name: unknown, fallback: string): string {
  const cleaned = typeof name === "string" ? name.replace(/\s+/g, " ").trim() : "";
  if (cleaned === "") return fallback;
  return cleaned.length > MAX_NAME_LENGTH ? cleaned.slice(0, MAX_NAME_LENGTH).trim() : cleaned;
}

export function createPresetId(now: number, seed: number): string {
  return `p-${now.toString(36)}-${Math.abs(seed).toString(36)}`;
}

export function serializePreset(
  name: unknown,
  data: unknown,
  now: number,
  idSeed: number,
): StoredPreset {
  return {
    id: createPresetId(now, idSeed),
    name: normalizePresetName(name, `Preset ${idSeed}`),
    createdAt: typeof now === "number" && Number.isFinite(now) ? Math.floor(now) : 0,
    data,
  };
}

export function isValidPresetEntry(value: unknown): value is StoredPreset {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  if (typeof entry.id !== "string" || entry.id === "") return false;
  if (typeof entry.name !== "string" || entry.name.trim() === "") return false;
  if (typeof entry.createdAt !== "number" || !Number.isFinite(entry.createdAt) || entry.createdAt < 0) {
    return false;
  }
  if (typeof entry.data !== "object" || entry.data === null) return false;
  return true;
}

export interface ParseResult {
  presets: StoredPreset[];
  dropped: number;
}

export function parsePresets(raw: string | null | undefined): ParseResult {
  if (typeof raw !== "string" || raw.trim() === "") return { presets: [], dropped: 0 };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { presets: [], dropped: 1 };
  }
  if (!Array.isArray(parsed)) return { presets: [], dropped: 1 };
  const presets: StoredPreset[] = [];
  let dropped = 0;
  for (const entry of parsed) {
    if (isValidPresetEntry(entry)) {
      presets.push(entry);
    } else {
      dropped += 1;
    }
  }
  return { presets, dropped };
}

export interface CapResult {
  presets: StoredPreset[];
  evicted: number;
}

export function capPresets(presets: StoredPreset[], max: number = MAX_PRESETS): CapResult {
  if (presets.length <= max) return { presets, evicted: 0 };
  return { presets: presets.slice(0, max), evicted: presets.length - max };
}

export function insertPreset(
  existing: StoredPreset[],
  preset: StoredPreset,
  max: number = MAX_PRESETS,
): CapResult {
  const withoutDuplicate = existing.filter((entry) => entry.id !== preset.id);
  return capPresets([preset, ...withoutDuplicate], max);
}

export function removePreset(existing: StoredPreset[], id: string): StoredPreset[] {
  return existing.filter((entry) => entry.id !== id);
}
