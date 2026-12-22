export const TRACKER_PARAMS = [
  "fbclid",
  "gclid",
  "dclid",
  "gbraid",
  "wbraid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "_hsenc",
  "_hsmi",
  "hsCtaTracking",
  "vero_id",
  "vero_conv",
  "igshid",
  "twclid",
  "li_fat_id",
] as const;

export type StripStatus = "cleaned" | "unchanged" | "invalid";

export interface StripOptions {
  whitelist?: string[];
  extraStrip?: string[];
}

export interface StripResult {
  original: string;
  cleaned: string;
  removed: string[];
  kept: string[];
  status: StripStatus;
  note?: string;
}

export interface StripSummary {
  total: number;
  changed: number;
  unchanged: number;
  invalid: number;
}

export function parseUrlList(text: string): string[] {
  return text
    .split(/\r\n?|\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function decodeKey(rawKey: string): string {
  const normalized = rawKey.replace(/\+/g, " ");

  try {
    return decodeURIComponent(normalized);
  } catch {
    return normalized;
  }
}

function normalizeKeys(keys: string[] | undefined): Set<string> {
  return new Set(
    (keys ?? [])
      .map((key) => key.trim().toLowerCase())
      .filter((key) => key.length > 0),
  );
}

export function stripUrl(line: string, options: StripOptions = {}): StripResult {
  let url: URL;

  try {
    url = new URL(line);
  } catch {
    return {
      original: line,
      cleaned: line,
      removed: [],
      kept: [],
      status: "invalid",
      note: "Invalid URL. Enter an absolute URL including its protocol.",
    };
  }

  const whitelist = normalizeKeys(options.whitelist);
  const extraStrip = normalizeKeys(options.extraStrip);
  const defaultTrackers = new Set<string>(
    TRACKER_PARAMS.map((key) => key.toLowerCase()),
  );
  const rawQuery = url.search.startsWith("?") ? url.search.slice(1) : "";
  const parts = rawQuery.length > 0 ? rawQuery.split("&") : [];
  const keptParts: string[] = [];
  const removed: string[] = [];
  const kept: string[] = [];

  for (const part of parts) {
    const equalsIndex = part.indexOf("=");
    const rawKey = equalsIndex === -1 ? part : part.slice(0, equalsIndex);
    const key = decodeKey(rawKey);
    const normalizedKey = key.toLowerCase();
    const isWhitelisted = whitelist.has(normalizedKey);
    const shouldStrip =
      normalizedKey.startsWith("utm_") ||
      defaultTrackers.has(normalizedKey) ||
      extraStrip.has(normalizedKey);

    if (!isWhitelisted && shouldStrip) {
      removed.push(key);
    } else {
      keptParts.push(part);
      kept.push(key);
    }
  }

  if (removed.length === 0) {
    return {
      original: line,
      cleaned: line,
      removed,
      kept,
      status: "unchanged",
    };
  }

  url.search = keptParts.length > 0 ? `?${keptParts.join("&")}` : "";

  return {
    original: line,
    cleaned: url.href,
    removed,
    kept,
    status: "cleaned",
  };
}

export function summarize(rows: StripResult[]): StripSummary {
  return rows.reduce<StripSummary>(
    (summary, row) => {
      summary.total += 1;

      if (row.status === "cleaned") {
        summary.changed += 1;
      } else if (row.status === "invalid") {
        summary.invalid += 1;
      } else {
        summary.unchanged += 1;
      }

      return summary;
    },
    { total: 0, changed: 0, unchanged: 0, invalid: 0 },
  );
}

function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }

  return value;
}

export function toCsvReport(rows: StripResult[]): string {
  const header = ["original", "cleaned", "status", "removed", "kept", "note"];
  const lines = rows.map((row) =>
    [
      row.original,
      row.cleaned,
      row.status,
      row.removed.join(";"),
      row.kept.join(";"),
      row.note ?? "",
    ]
      .map(escapeCsvField)
      .join(","),
  );

  return [header.join(","), ...lines].join("\r\n");
}