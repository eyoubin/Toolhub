"use client";

import * as React from "react";
import {
  MAX_PRESETS,
  insertPreset,
  parsePresets,
  removePreset,
  serializePreset,
  storageKeyFor,
  type StoredPreset,
} from "./local-presets";

export interface LocalPresetsOptions {
  maxPresets?: number;
}

export interface LocalPresetsSnapshot {
  presets: StoredPreset[];
  lastError: string | null;
  notice: string | null;
  unavailable: boolean;
}

export interface LocalPresetsState extends LocalPresetsSnapshot {
  save: (name: string, data: unknown) => boolean;
  apply: (id: string) => unknown | undefined;
  remove: (id: string) => void;
  clearAll: () => void;
  storageKey: string;
}

interface Store {
  key: string;
  storage: Storage | null;
  loaded: boolean;
  unavailable: boolean;
  presets: StoredPreset[];
  lastError: string | null;
  notice: string | null;
  snapshot: LocalPresetsSnapshot;
  listeners: Set<() => void>;
}

const EMPTY_SNAPSHOT: LocalPresetsSnapshot = {
  presets: [],
  lastError: null,
  notice: null,
  unavailable: false,
};

const stores = new Map<string, Store>();

function buildSnapshot(store: Store): LocalPresetsSnapshot {
  store.snapshot = {
    presets: store.presets,
    lastError: store.lastError,
    notice: store.notice,
    unavailable: store.unavailable,
  };
  return store.snapshot;
}

function notify(store: Store): void {
  for (const listener of store.listeners) listener();
}

function loadStore(store: Store): void {
  store.loaded = true;
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
    const probeKey = `${store.key}.__probe`;
    storage.setItem(probeKey, "1");
    storage.removeItem(probeKey);
  } catch {
    store.storage = null;
    store.unavailable = true;
    buildSnapshot(store);
    return;
  }
  store.storage = storage;
  try {
    const parsed = parsePresets(storage.getItem(store.key));
    store.presets = parsed.presets;
    if (parsed.dropped > 0) {
      store.lastError = `${parsed.dropped} stored preset${parsed.dropped === 1 ? " was" : "s were"} corrupted and dropped.`;
    }
  } catch {
    store.lastError = "Stored presets could not be read.";
  }
  buildSnapshot(store);
}

function subscribeStore(key: string, onStoreChange: () => void): () => void {
  const store = getStore(key);
  store.listeners.add(onStoreChange);
  return () => {
    store.listeners.delete(onStoreChange);
  };
}

function getSnapshotOfStore(key: string): LocalPresetsSnapshot {
  const store = getStore(key);
  if (!store.loaded) loadStore(store);
  return store.snapshot;
}

function getStore(key: string): Store {
  let store = stores.get(key);
  if (!store) {
    store = {
      key,
      storage: null,
      loaded: false,
      unavailable: false,
      presets: [],
      lastError: null,
      notice: null,
      snapshot: EMPTY_SNAPSHOT,
      listeners: new Set(),
    };
    stores.set(key, store);
  }
  return store;
}

function persist(store: Store, next: StoredPreset[]): boolean {
  if (!store.storage) {
    store.lastError = "Presets could not be saved in this browser.";
    buildSnapshot(store);
    notify(store);
    return false;
  }
  try {
    store.storage.setItem(store.key, JSON.stringify(next));
    return true;
  } catch {
    store.lastError = "Presets could not be saved in this browser.";
    buildSnapshot(store);
    notify(store);
    return false;
  }
}

function commit(store: Store, next: StoredPreset[], notice: string | null): boolean {
  if (!persist(store, next)) return false;
  store.presets = next;
  store.notice = notice;
  store.lastError = null;
  buildSnapshot(store);
  notify(store);
  return true;
}

export function useLocalPresets(
  toolSlug: string,
  options?: LocalPresetsOptions,
): LocalPresetsState {
  const storageKey = storageKeyFor(toolSlug);
  const maxPresets = options?.maxPresets ?? MAX_PRESETS;
  const store = getStore(storageKey);

  const subscribe = React.useCallback(
    (onStoreChange: () => void) => subscribeStore(storageKey, onStoreChange),
    [storageKey],
  );

  const snapshot = React.useSyncExternalStore(
    subscribe,
    () => getSnapshotOfStore(storageKey),
    () => EMPTY_SNAPSHOT,
  );

  function save(name: string, data: unknown): boolean {
    if (store.unavailable) return false;
    try {
      const preset = serializePreset(name, data, Date.now(), store.presets.length);
      const capped = insertPreset(store.presets, preset, maxPresets);
      const notice =
        capped.evicted > 0
          ? `Preset storage limit reached (${maxPresets}) — the oldest preset${capped.evicted === 1 ? " was" : "s were"} removed.`
          : null;
      return commit(store, capped.presets, notice);
    } catch {
      store.lastError = "Preset could not be saved.";
      buildSnapshot(store);
      notify(store);
      return false;
    }
  }

  function apply(id: string): unknown | undefined {
    return store.presets.find((preset) => preset.id === id)?.data;
  }

  function remove(id: string): void {
    if (store.unavailable) return;
    commit(store, removePreset(store.presets, id), null);
  }

  function clearAll(): void {
    if (store.unavailable) return;
    try {
      store.storage?.removeItem(store.key);
    } catch {
      store.lastError = "Stored presets could not be cleared.";
      buildSnapshot(store);
      notify(store);
      return;
    }
    store.presets = [];
    store.notice = null;
    store.lastError = null;
    buildSnapshot(store);
    notify(store);
  }

  return {
    presets: snapshot.presets,
    lastError: snapshot.lastError,
    notice: snapshot.notice,
    unavailable: snapshot.unavailable,
    save,
    apply,
    remove,
    clearAll,
    storageKey,
  };
}
