export const RECENT_TOOLS_STORAGE_KEY = "toolhub.recent";
export const RECENT_TOOLS_CAP = 6;

export interface RecentToolEntry {
  slug: string;
  visitedAt: number;
}

function isRecentToolEntry(value: unknown): value is RecentToolEntry {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.slug === "string" &&
    candidate.slug.trim().length > 0 &&
    typeof candidate.visitedAt === "number" &&
    Number.isFinite(candidate.visitedAt)
  );
}

export function parseRecentTools(
  raw: string | null | undefined,
): RecentToolEntry[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const latestBySlug = new Map<string, RecentToolEntry>();
  for (const item of parsed) {
    if (!isRecentToolEntry(item)) continue;
    const slug = item.slug.trim();
    const existing = latestBySlug.get(slug);
    if (!existing || item.visitedAt >= existing.visitedAt) {
      latestBySlug.set(slug, { slug, visitedAt: item.visitedAt });
    }
  }
  return [...latestBySlug.values()]
    .sort((left, right) => right.visitedAt - left.visitedAt)
    .slice(0, RECENT_TOOLS_CAP);
}

export function recordRecentToolVisit(
  entries: readonly RecentToolEntry[],
  slug: string,
  visitedAt: number = Date.now(),
): RecentToolEntry[] {
  return [
    { slug, visitedAt },
    ...entries.filter((entry) => entry.slug !== slug),
  ].slice(0, RECENT_TOOLS_CAP);
}

export function serializeRecentTools(
  entries: readonly RecentToolEntry[],
): string {
  return JSON.stringify(entries);
}
