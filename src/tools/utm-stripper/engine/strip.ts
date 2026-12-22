/**
 * UTM & Tracking Stripper engine.
 *
 * Pure, syntactic URL cleaning. Parsing uses the URL API for validation only;
 * the original query string is edited segment by segment so parameter order,
 * values, percent-encoding and fragments survive exactly as pasted.
 */

export interface UrlParam {
  key: string;
  value: string;
}

export type UrlCleanStatus = "cleaned" | "unchanged" | "invalid";

export interface UrlCleanResult {
  original: string;
  cleaned: string;
  removed: UrlParam[];
  kept: UrlParam[];
  status: UrlCleanStatus;
  note: string;
}

export interface UrlCleanCounts {
  total: number;
  changed: number;
  unchanged: number;
  invalid: number;
}

export interface UrlCleanBatch {
  results: UrlCleanResult[];
  counts: UrlCleanCounts;
  /** Human-readable messages for rows that could not be parsed as URLs. */
  warnings: string[];
}

export interface StripOptions {
  /** Parameter names that are never removed. Wins over every strip rule. */
  whitelist?: readonly string[];
  /** Extra parameter names to remove in addition to the default trackers. */
  customStrip?: readonly string[];
}

/**
 * Conservative default tracker set. `utm_*` is matched as a prefix; these
 * names are matched exactly. `ref` and `ref_src` are deliberately excluded
 * because they frequently carry meaningful navigation state.
 */
export const DEFAULT_TRACKERS = [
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

const DEFAULT_TRACKER_SET = new Set(
  DEFAULT_TRACKERS.map((name) => name.toLowerCase()),
);

/** Split pasted URLs on newlines, commas and whitespace, preserving order. */
export function parseUrlList(input: string): string[] {
  return input.split(/[\s,]+/).filter((token) => token.length > 0);
}

/** Split a user-entered parameter list on commas and whitespace. */
export function parseNameList(input: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const token of input.split(/[\s,]+/)) {
    const name = token.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names;
}

function normalizeNames(names: readonly string[] | undefined): Set<string> {
  return new Set((names ?? []).map((name) => name.trim().toLowerCase()).filter(Boolean));
}

function shouldStrip(
  rawKey: string,
  whitelist: ReadonlySet<string>,
  customStrip: ReadonlySet<string>,
): boolean {
  const key = rawKey.toLowerCase();
  if (whitelist.has(key)) return false;
  if (customStrip.has(key)) return true;
  if (key.startsWith("utm_")) return true;
  return DEFAULT_TRACKER_SET.has(key);
}

function splitParam(segment: string): UrlParam {
  const equals = segment.indexOf("=");
  if (equals === -1) return { key: segment, value: "" };
  return {
    key: segment.slice(0, equals),
    value: segment.slice(equals + 1),
  };
}

function formatParam(param: UrlParam): string {
  return param.key + "=" + param.value;
}

export function cleanUrl(
  original: string,
  options: StripOptions = {},
): UrlCleanResult {
  try {
    const parsed = new URL(original);
    void parsed;
  } catch {
    return {
      original,
      cleaned: original,
      removed: [],
      kept: [],
      status: "invalid",
      note: "Not an absolute URL; left unchanged.",
    };
  }

  // The URL object validates the input. Raw slicing keeps the original
  // encoding, parameter order and fragment rather than re-serializing them.
  const hashIndex = original.indexOf("#");
  const beforeFragment = hashIndex === -1 ? original : original.slice(0, hashIndex);
  const fragment = hashIndex === -1 ? "" : original.slice(hashIndex);
  const queryIndex = beforeFragment.indexOf("?");
  const hasQuery = queryIndex !== -1;
  const base = hasQuery ? beforeFragment.slice(0, queryIndex) : beforeFragment;
  const rawQuery = hasQuery ? beforeFragment.slice(queryIndex + 1) : "";

  const whitelist = normalizeNames(options.whitelist);
  const customStrip = normalizeNames(options.customStrip);
  const removed: UrlParam[] = [];
  const kept: UrlParam[] = [];
  const keptSegments: string[] = [];

  if (hasQuery) {
    for (const segment of rawQuery.split("&")) {
      if (segment === "") {
        // Preserve empty separators when nothing else is removed.
        keptSegments.push(segment);
        continue;
      }
      const param = splitParam(segment);
      if (shouldStrip(param.key, whitelist, customStrip)) {
        removed.push(param);
      } else {
        kept.push(param);
        keptSegments.push(segment);
      }
    }
  }

  let queryOut = "";
  if (keptSegments.length > 0) {
    const keptHasParam = keptSegments.some((segment) => segment !== "");
    if (keptHasParam || removed.length === 0) {
      queryOut = "?" + keptSegments.join("&");
    }
  }

  const cleaned = base + queryOut + fragment;
  const status: UrlCleanStatus = removed.length > 0 ? "cleaned" : "unchanged";
  const note =
    status === "cleaned"
      ? "Removed " + removed.length + " tracking parameter" + (removed.length === 1 ? "" : "s") + "."
      : kept.length > 0
        ? "No tracking parameters found."
        : "No query parameters.";

  return { original, cleaned, removed, kept, status, note };
}

export function cleanUrlList(
  input: string | readonly string[],
  options: StripOptions = {},
): UrlCleanBatch {
  const originals = typeof input === "string" ? parseUrlList(input) : [...input];
  const results = originals.map((original) => cleanUrl(original, options));
  const counts: UrlCleanCounts = {
    total: results.length,
    changed: results.filter((result) => result.status === "cleaned").length,
    unchanged: results.filter((result) => result.status === "unchanged").length,
    invalid: results.filter((result) => result.status === "invalid").length,
  };
  const warnings = results
    .map((result, index) =>
      result.status === "invalid"
        ? `Line ${index + 1}: ${result.original} (${result.note})`
        : "",
    )
    .filter((warning) => warning.length > 0);
  return { results, counts, warnings };
}

/** Cleaned URLs only, one per line, in input order (duplicates included). */
export function toCleanedList(results: readonly UrlCleanResult[]): string {
  return results.map((result) => result.cleaned).join("\n");
}

/** RFC-4180 field quoting: wrap on comma, quote or newline; double quotes. */
export function csvEscapeField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return value;
}

export const CSV_REPORT_HEADER = [
  "original",
  "cleaned",
  "status",
  "removed_keys",
  "removed_params",
  "kept_params",
  "note",
] as const;

/** Full per-URL report as RFC-4180 CSV, including invalid rows. */
export function toCsvReport(results: readonly UrlCleanResult[]): string {
  const lines = [CSV_REPORT_HEADER.join(",")];
  for (const result of results) {
    const fields = [
      result.original,
      result.cleaned,
      result.status,
      result.removed.map((param) => param.key).join(" | "),
      result.removed.map(formatParam).join(" | "),
      result.kept.map(formatParam).join(" | "),
      result.note,
    ];
    lines.push(fields.map(csvEscapeField).join(","));
  }
  return lines.join("\r\n");
}