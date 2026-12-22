import type {
  LinkPlatform,
  VaultData,
  VaultFilter,
  VaultItem,
  VaultItemPatch,
} from "./types";

export const STORAGE_KEY = "toolhub.link-vault.v1";
export const MAX_ITEMS = 500;
export const MAX_NOTE = 1000;
export const MAX_TITLE = 200;
export const MAX_TAG = 32;
export const MAX_TAGS = 10;
export const MAX_URL = 2048;

export const PLATFORM_LABELS: Record<LinkPlatform, string> = {
  x: "X",
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  other: "Other",
};

export const CSV_HEADER =
  "url,platform,title,note,tags,watched,createdAt,watchedAt";

export type TimeInput = number | string | Date;

export type UrlValidation =
  | { ok: true; url: string }
  | { ok: false; message: string };

export interface CreateItemInput {
  url: string;
  title?: string;
  note?: string;
  tags?: readonly string[] | string;
}

export type CreateItemResult =
  | { ok: true; item: VaultItem }
  | { ok: false; message: string };

export type ParseImportResult =
  | {
      ok: true;
      items: VaultItem[];
      added: number;
      skipped: number;
      warnings: string[];
    }
  | { ok: false; message: string };

const FALLBACK_EPOCH_ISO = "1970-01-01T00:00:00.000Z";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function coerceString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
}

function coerceBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const lowered = value.trim().toLowerCase();
    return lowered === "true" || lowered === "1" || lowered === "yes";
  }
  if (typeof value === "number") return value === 1;
  return false;
}

export function toIso(now?: TimeInput): string {
  if (now instanceof Date) {
    return Number.isNaN(now.getTime())
      ? new Date().toISOString()
      : now.toISOString();
  }
  if (typeof now === "number") {
    if (Number.isFinite(now)) {
      const date = new Date(now);
      if (!Number.isNaN(date.getTime())) return date.toISOString();
    }
    return new Date().toISOString();
  }
  if (typeof now === "string") {
    const date = new Date(now);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
    return new Date().toISOString();
  }
  return new Date().toISOString();
}

function normalizeTimestamp(value: unknown, fallback: string): string {
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    value instanceof Date
  ) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  return fallback;
}

export function validateUrl(input: string): UrlValidation {
  if (typeof input !== "string") {
    return { ok: false, message: "Enter a link." };
  }
  const trimmed = input.trim();
  if (trimmed === "") {
    return { ok: false, message: "Enter a link." };
  }
  if (/\s/.test(trimmed)) {
    return { ok: false, message: "Enter a valid http or https link." };
  }

  let candidate = trimmed;

  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) {
    const scheme = candidate
      .slice(0, candidate.indexOf("://"))
      .toLowerCase();
    if (scheme !== "http" && scheme !== "https") {
      return { ok: false, message: "Only http and https links are supported." };
    }
  } else if (
    /^(javascript|data|vbscript|file|blob|about|mailto|tel):/i.test(candidate)
  ) {
    return { ok: false, message: "Only http and https links are supported." };
  } else if (/^https?:/i.test(candidate)) {
    candidate = candidate.replace(
      /^https?:/i,
      (scheme) => scheme.toLowerCase() + "//",
    );
  } else {
    candidate = "https://" + candidate;
  }

  if (candidate.length > MAX_URL) {
    return {
      ok: false,
      message: `Links must be ${MAX_URL} characters or fewer.`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, message: "Enter a valid http or https link." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, message: "Only http and https links are supported." };
  }
  if (parsed.hostname === "") {
    return { ok: false, message: "Enter a link with a hostname." };
  }

  return { ok: true, url: parsed.toString() };
}

function hostMatches(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith("." + domain);
}

export function platformForUrl(url: string): LinkPlatform {
  let hostname = "";
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return "other";
  }
  if (hostMatches(hostname, "x.com") || hostMatches(hostname, "twitter.com")) {
    return "x";
  }
  if (
    hostMatches(hostname, "youtube.com") ||
    hostMatches(hostname, "youtu.be")
  ) {
    return "youtube";
  }
  if (hostMatches(hostname, "instagram.com")) return "instagram";
  if (
    hostMatches(hostname, "facebook.com") ||
    hostMatches(hostname, "fb.watch")
  ) {
    return "facebook";
  }
  if (hostMatches(hostname, "tiktok.com")) return "tiktok";
  return "other";
}

export function platformLabel(platform: LinkPlatform): string {
  return PLATFORM_LABELS[platform] ?? PLATFORM_LABELS.other;
}

export function sanitizeTitle(value: unknown): string {
  const cleaned = coerceString(value)
    .replace(/[\u0000-\u001F\u007F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= MAX_TITLE) return cleaned;
  return cleaned.slice(0, MAX_TITLE).trim();
}

export function sanitizeNote(value: unknown): string {
  const normalized = coerceString(value).replace(/\r\n?/g, "\n");
  const cleaned = normalized
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (cleaned.length <= MAX_NOTE) return cleaned;
  return cleaned.slice(0, MAX_NOTE).trim();
}

export function normalizeTag(value: unknown): string {
  const cleaned = coerceString(value)
    .replace(/[\u0000-\u001F\u007F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned === "") return "";
  if (cleaned.length <= MAX_TAG) return cleaned;
  return cleaned.slice(0, MAX_TAG).trim();
}

export function normalizeTags(input: unknown): string[] {
  let raw: unknown[];
  if (Array.isArray(input)) {
    raw = input;
  } else if (typeof input === "string") {
    raw = input.split(/[,;]/);
  } else {
    return [];
  }
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const entry of raw) {
    const tag = normalizeTag(entry);
    if (tag === "") continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
    if (tags.length >= MAX_TAGS) break;
  }
  return tags;
}

function fallbackTitle(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return sanitizeTitle(url);
  }
  const path = parsed.pathname === "/" ? "" : parsed.pathname;
  const base = parsed.hostname + path;
  return sanitizeTitle(base === "" ? url : base);
}

function sanitizeId(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 120);
}

function makeId(iso: string): string {
  const base = iso.replace(/\D/g, "").slice(0, 13) || "0";
  let random = "";
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    random = crypto.randomUUID();
  } else {
    random =
      Math.random().toString(36).slice(2, 10) +
      Math.random().toString(36).slice(2, 6);
  }
  return `lv-${base}-${random}`;
}

export function createItem(
  input: CreateItemInput,
  now?: TimeInput,
  id?: string,
): CreateItemResult {
  const validation = validateUrl(input?.url ?? "");
  if (!validation.ok) {
    return { ok: false, message: validation.message };
  }
  const url = validation.url;
  const iso = toIso(now);
  const title = sanitizeTitle(input.title) || fallbackTitle(url);
  const item: VaultItem = {
    id: sanitizeId(id) || makeId(iso),
    url,
    platform: platformForUrl(url),
    title,
    note: sanitizeNote(input.note),
    tags: normalizeTags(input.tags),
    watched: false,
    createdAt: iso,
    updatedAt: iso,
    watchedAt: null,
  };
  return { ok: true, item };
}

export function updateItem(
  item: VaultItem,
  patch: VaultItemPatch,
  now?: TimeInput,
): VaultItem {
  const iso = toIso(now);
  let url = item.url;
  if (typeof patch.url === "string") {
    const validation = validateUrl(patch.url);
    if (validation.ok) url = validation.url;
  }
  const titleSource = patch.title !== undefined ? patch.title : item.title;
  const title = sanitizeTitle(titleSource) || fallbackTitle(url);
  const note =
    patch.note !== undefined ? sanitizeNote(patch.note) : sanitizeNote(item.note);
  const tags =
    patch.tags !== undefined ? normalizeTags(patch.tags) : normalizeTags(item.tags);
  const watched =
    patch.watched !== undefined ? Boolean(patch.watched) : item.watched;
  let watchedAt = item.watchedAt;
  if (watched) {
    if (!item.watched || !watchedAt) watchedAt = iso;
  } else {
    watchedAt = null;
  }
  return {
    ...item,
    url,
    platform: platformForUrl(url),
    title,
    note,
    tags,
    watched,
    createdAt: item.createdAt,
    updatedAt: iso,
    watchedAt,
  };
}

export function toggleWatched(item: VaultItem, now?: TimeInput): VaultItem {
  const iso = toIso(now);
  const watched = !item.watched;
  return {
    ...item,
    watched,
    updatedAt: iso,
    watchedAt: watched ? iso : null,
  };
}

function normalizeRawItem(raw: unknown, index: number): VaultItem | null {
  const record = asRecord(raw);
  if (!record) return null;
  if (typeof record.url !== "string") return null;
  const validation = validateUrl(record.url);
  if (!validation.ok) return null;
  const url = validation.url;
  const createdAt = normalizeTimestamp(record.createdAt, FALLBACK_EPOCH_ISO);
  const updatedAt = normalizeTimestamp(record.updatedAt, createdAt);
  const watched = coerceBoolean(record.watched);
  const watchedAt = watched
    ? normalizeTimestamp(record.watchedAt, updatedAt)
    : null;
  const id =
    sanitizeId(record.id) ||
    `lv-${createdAt.replace(/\D/g, "") || "0"}-${index}`;
  return {
    id,
    url,
    platform: platformForUrl(url),
    title: sanitizeTitle(record.title) || fallbackTitle(url),
    note: sanitizeNote(record.note),
    tags: normalizeTags(record.tags),
    watched,
    createdAt,
    updatedAt,
    watchedAt,
  };
}

export function normalizeVault(raw: unknown): VaultData {
  const record = asRecord(raw);
  if (!record) return { version: 1, items: [] };
  if (record.version !== undefined && record.version !== 1) {
    return { version: 1, items: [] };
  }
  if (!Array.isArray(record.items)) return { version: 1, items: [] };

  const items: VaultItem[] = [];
  const seenIds = new Set<string>();
  for (
    let index = 0;
    index < record.items.length && items.length < MAX_ITEMS;
    index += 1
  ) {
    const item = normalizeRawItem(record.items[index], index);
    if (!item) continue;
    let id = item.id;
    let suffix = 1;
    while (seenIds.has(id)) {
      id = `${item.id}-${suffix}`;
      suffix += 1;
    }
    seenIds.add(id);
    items.push(id === item.id ? item : { ...item, id });
  }
  return { version: 1, items };
}

export function filterItems(
  items: readonly VaultItem[],
  filter: VaultFilter = {},
): VaultItem[] {
  const query =
    typeof filter.query === "string" ? filter.query.trim().toLowerCase() : "";
  const platform = filter.platform ?? "all";
  const status = filter.status ?? "all";
  return items.filter((item) => {
    if (platform !== "all" && item.platform !== platform) return false;
    if (status === "watched" && !item.watched) return false;
    if (status === "unread" && item.watched) return false;
    if (query !== "") {
      const haystack = [item.title, item.note, item.tags.join(" "), item.url]
        .join("\n")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function sortItems(items: readonly VaultItem[]): VaultItem[] {
  return items
    .map((item, index) => ({
      item,
      index,
      time: Date.parse(item.createdAt),
    }))
    .sort((a, b) => {
      const aTime = Number.isNaN(a.time) ? 0 : a.time;
      const bTime = Number.isNaN(b.time) ? 0 : b.time;
      if (bTime !== aTime) return bTime - aTime;
      return a.index - b.index;
    })
    .map((entry) => entry.item);
}

export function exportJson(data: VaultData): string {
  return JSON.stringify({ version: 1, items: data.items }, null, 2);
}

function csvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return value;
}

export function exportCsv(items: readonly VaultItem[]): string {
  const rows: string[] = [CSV_HEADER];
  for (const item of items) {
    rows.push(
      [
        csvField(item.url),
        csvField(item.platform),
        csvField(item.title),
        csvField(item.note),
        csvField(item.tags.join(";")),
        csvField(item.watched ? "true" : "false"),
        csvField(item.createdAt),
        csvField(item.watchedAt ?? ""),
      ].join(","),
    );
  }
  return rows.join("\r\n");
}

export function parseImport(
  text: string,
  existing: readonly VaultItem[],
  now?: TimeInput,
): ParseImportResult {
  if (typeof text !== "string" || text.trim() === "") {
    return { ok: false, message: "Import file is empty." };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, message: "Import file is not valid JSON." };
  }

  let rawItems: unknown[];
  if (Array.isArray(parsed)) {
    rawItems = parsed;
  } else {
    const record = asRecord(parsed);
    if (!record || !Array.isArray(record.items)) {
      return {
        ok: false,
        message:
          "Import must be a vault object with an items array or a JSON array of links.",
      };
    }
    if (record.version !== undefined && record.version !== 1) {
      return {
        ok: false,
        message:
          "Unsupported vault version. Only version 1 imports are supported.",
      };
    }
    rawItems = record.items;
  }

  const nowIso = toIso(now);
  const existingUrls = new Set<string>();
  const usedIds = new Set<string>();
  for (const item of existing) {
    const validation = validateUrl(item.url);
    if (validation.ok) existingUrls.add(validation.url.toLowerCase());
    usedIds.add(item.id);
  }

  const maxAddable = Math.max(0, MAX_ITEMS - existing.length);
  const addedItems: VaultItem[] = [];
  const warnings: string[] = [];
  let skipped = 0;
  let capWarned = false;

  rawItems.forEach((raw, index) => {
    const label = `Entry ${index + 1}`;
    if (addedItems.length >= maxAddable) {
      skipped += 1;
      if (!capWarned) {
        warnings.push(
          `Vault limit reached: only ${maxAddable} of ${rawItems.length} imported link${rawItems.length === 1 ? "" : "s"} could be added (${MAX_ITEMS} maximum).`,
        );
        capWarned = true;
      }
      return;
    }
    const record = asRecord(raw);
    if (!record || typeof record.url !== "string") {
      skipped += 1;
      warnings.push(`${label} skipped: missing or invalid URL.`);
      return;
    }
    const validation = validateUrl(record.url);
    if (!validation.ok) {
      skipped += 1;
      warnings.push(`${label} skipped: ${validation.message}`);
      return;
    }
    const urlKey = validation.url.toLowerCase();
    if (existingUrls.has(urlKey)) {
      skipped += 1;
      warnings.push(`${label} skipped: duplicate link already saved.`);
      return;
    }
    existingUrls.add(urlKey);

    const createdAt = normalizeTimestamp(record.createdAt, nowIso);
    const updatedAt = normalizeTimestamp(record.updatedAt, createdAt);
    const watched = coerceBoolean(record.watched);
    const watchedAt = watched
      ? normalizeTimestamp(record.watchedAt, updatedAt)
      : null;

    let id = sanitizeId(record.id);
    if (id === "" || usedIds.has(id)) {
      const baseId = `lv-import-${nowIso.replace(/\D/g, "").slice(0, 13)}-${index}`;
      id = baseId;
      let suffix = 1;
      while (usedIds.has(id)) {
        id = `${baseId}-${suffix}`;
        suffix += 1;
      }
    }
    usedIds.add(id);

    addedItems.push({
      id,
      url: validation.url,
      platform: platformForUrl(validation.url),
      title: sanitizeTitle(record.title) || fallbackTitle(validation.url),
      note: sanitizeNote(record.note),
      tags: normalizeTags(record.tags),
      watched,
      createdAt,
      updatedAt,
      watchedAt,
    });
  });

  return {
    ok: true,
    items: addedItems,
    added: addedItems.length,
    skipped,
    warnings,
  };
}