import { DEFAULT_SEED } from "./types";

export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: T[]): T;
  bool(probability?: number): boolean;
}

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

export function hashSeed(seed: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function resolveSeed(seed?: string): string {
  const trimmed = typeof seed === "string" ? seed.trim() : "";
  return trimmed.length > 0 ? trimmed : DEFAULT_SEED;
}

export function createRng(seed: string): Rng {
  const next = mulberry32(hashSeed(seed));
  return {
    next() {
      return next();
    },
    int(min: number, max: number): number {
      if (!Number.isFinite(min) || !Number.isFinite(max)) {
        return Number.isFinite(min) ? Math.trunc(min) : 0;
      }
      const lo = Math.ceil(Math.min(min, max));
      const hi = Math.floor(Math.max(min, max));
      if (hi < lo) {
        return lo;
      }
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    pick<T>(items: T[]): T {
      if (items.length === 0) {
        throw new Error("cannot pick from an empty array");
      }
      const index = Math.floor(next() * items.length);
      return items[Math.min(items.length - 1, index)];
    },
    bool(probability = 0.5): boolean {
      const p = Number.isFinite(probability)
        ? Math.min(1, Math.max(0, probability))
        : 0.5;
      return next() < p;
    },
  };
}