import type { VaultData } from "./types";
import { STORAGE_KEY, normalizeVault } from "./vault";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface LoadVaultResult {
  data: VaultData;
  warning: string | null;
}

export interface SaveVaultResult {
  ok: boolean;
  message?: string;
}

export function emptyVault(): VaultData {
  return { version: 1, items: [] };
}

export function loadVault(
  storage: StorageLike | null | undefined,
): LoadVaultResult {
  if (!storage) {
    return {
      data: emptyVault(),
      warning:
        "Browser storage is unavailable, so saved links cannot be loaded.",
    };
  }

  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      data: emptyVault(),
      warning: "Saved links could not be read from this browser.",
    };
  }

  if (raw === null || raw.trim() === "") {
    return { data: emptyVault(), warning: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      data: emptyVault(),
      warning:
        "Stored link data is corrupted and could not be read. Starting with an empty vault.",
    };
  }

  const record =
    typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;

  if (
    !record ||
    !Array.isArray(record.items) ||
    (record.version !== undefined && record.version !== 1)
  ) {
    return {
      data: emptyVault(),
      warning:
        "Stored link data is corrupted or unsupported and could not be read. Starting with an empty vault.",
    };
  }

  const data = normalizeVault(parsed);
  const dropped = record.items.length - data.items.length;
  let warning: string | null = null;
  if (dropped > 0) {
    warning = `${dropped} stored link${dropped === 1 ? " was" : "s were"} skipped while loading.`;
  }
  return { data, warning };
}

export function saveVault(
  storage: StorageLike | null | undefined,
  data: VaultData,
): SaveVaultResult {
  if (!storage) {
    return {
      ok: false,
      message:
        "Browser storage is unavailable, so saved links cannot be persisted.",
    };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true };
  } catch (error) {
    let name = "";
    if (typeof error === "object" && error !== null && "name" in error) {
      const candidate = (error as { name?: unknown }).name;
      name = typeof candidate === "string" ? candidate : "";
    }
    if (
      name === "QuotaExceededError" ||
      name === "NS_ERROR_DOM_QUOTA_REACHED"
    ) {
      return {
        ok: false,
        message:
          "Browser storage is full, so the latest change could not be saved.",
      };
    }
    return {
      ok: false,
      message: "Saved links could not be saved in this browser.",
    };
  }
}