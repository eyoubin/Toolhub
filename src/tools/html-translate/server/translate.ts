import { LANGUAGES, SOURCE_LANGUAGE_CODES } from "../engine/languages";
import { joinEdgeWhitespace, splitEdgeWhitespace } from "../engine/edge";
import { findProtectedRanges } from "@/lib/protected-tokens";

/**
 * Server-side translation via Google's free endpoint (no key).
 *
 * 429-proofing (learned from production):
 *  1. MERGING — text nodes are newline-joined into as few Google calls as
 *     possible (≤3200 chars / ≤40 nodes), with alignment verified and a
 *     per-node fallback when the response doesn't split back cleanly.
 *  2. PACING — a module-wide pacer spaces every call ≥320 ms apart, plus a
 *     shared cooldown after any 429/503 so concurrent batches behave.
 *  3. CACHE — successful translations live 24 h, so retrying a failed run
 *     only translates the segments that are still missing.
 */

const MAX_SEGMENTS = 400;
const MAX_SEGMENT_CHARS = 10_000;
const MAX_TOTAL_CHARS = 200_000;
const MIN_CALL_INTERVAL_MS = 320;
const CONCURRENCY = 2;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 3000;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function maskProtectedTokens(text: string): {
  masked: string;
  hasLetters: boolean;
  restore: (translated: string) => string;
} {
  const ranges = findProtectedRanges(text);
  if (ranges.length === 0) {
    return {
      masked: text,
      hasLetters: /\p{L}/u.test(text),
      restore: (translated) => translated,
    };
  }
  const OPEN = "\uE000";
  const CLOSE = "\uE001";
  const tokens: string[] = [];
  let masked = "";
  let last = 0;
  for (const range of ranges) {
    masked += text.slice(last, range.start);
    masked += `${OPEN}${tokens.length}${CLOSE}`;
    tokens.push(text.slice(range.start, range.end));
    last = range.end;
  }
  masked += text.slice(last);
  const sentinelRe = new RegExp(`${OPEN}(\\d+)${CLOSE}`, "g");
  return {
    masked,
    hasLetters: /\p{L}/u.test(masked),
    restore: (translated) =>
      translated.replace(sentinelRe, (_m, index: string) =>
        tokens[Number(index)] ?? "",
      ),
  };
}

interface GtxResult {
  text: string;
  detected?: string;
}

let lastCallAt = 0;
let cooldownUntil = 0;

async function paceCall(): Promise<void> {
  const now = Date.now();
  if (now < cooldownUntil) await delay(cooldownUntil - now);
  const gap = Date.now() - lastCallAt;
  if (gap < MIN_CALL_INTERVAL_MS) await delay(MIN_CALL_INTERVAL_MS - gap);
  lastCallAt = Date.now();
}

class RetryableError extends Error {}

async function gtxCall(
  text: string,
  source: string,
  target: string,
): Promise<GtxResult> {
  await paceCall();
  const url =
    "https://translate.googleapis.com/translate_a/single?client=gtx&dt=t" +
    `&sl=${encodeURIComponent(source)}&tl=${encodeURIComponent(target)}` +
    `&q=${encodeURIComponent(text)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; ToolHub/1.0)" },
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 429) {
    cooldownUntil = Math.max(cooldownUntil, Date.now() + 20_000);
    throw new RetryableError("Google rate limit hit (429) — cooling down");
  }
  if (res.status === 503 || res.status >= 500) {
    cooldownUntil = Math.max(cooldownUntil, Date.now() + 8_000);
    throw new RetryableError(`Translation provider returned ${res.status}`);
  }
  if (!res.ok) {
    throw new Error(`Translation provider returned ${res.status}`);
  }
  const data: unknown = await res.json();
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error("Unexpected translation provider response");
  }
  const sentences = data[0] as unknown[];
  const translated = sentences
    .map((s) => (Array.isArray(s) ? String(s[0] ?? "") : ""))
    .join("");
  const detected = typeof data[2] === "string" ? data[2] : undefined;
  return { text: translated, detected };
}

async function gtxWithRetry(
  text: string,
  source: string,
  target: string,
): Promise<GtxResult> {
  let lastError: Error = new Error("translation failed");
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await gtxCall(text, source, target);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (!(lastError instanceof RetryableError)) throw lastError;
      await delay(1200 * Math.pow(2, attempt));
    }
  }
  throw lastError;
}

function chunkText(text: string): string[] {
  const chunks: string[] = [];
  let current = "";
  for (const sentence of text.split(/(?<=[.!?।。]\s)/)) {
    if ((current + sentence).length > 3500 && current) {
      chunks.push(current);
      current = sentence;
    } else {
      current += sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function translateSingle(
  text: string,
  source: string,
  target: string,
): Promise<GtxResult> {
  if (text.length <= 3500) {
    return gtxWithRetry(text, source, target);
  }
  const results: GtxResult[] = [];
  for (const chunk of chunkText(text)) {
    results.push(await gtxWithRetry(chunk, source, target));
  }
  return {
    text: results.map((r) => r.text).join(" "),
    detected: results.find((r) => r.detected)?.detected,
  };
}

/**
 * Translate several nodes in ONE Google call (newline-joined). Returns the
 * per-node translations, or null when the response didn't split back into
 * the same number of lines — the caller falls back to per-node translation.
 */
async function translateJoinedBatch(
  nodes: string[],
  source: string,
  target: string,
): Promise<{ lines: string[]; detected?: string } | null> {
  if (nodes.length < 2) return null;
  const joined = nodes.join("\n");
  if (joined.length > 3500) return null;
  try {
    const result = await gtxWithRetry(joined, source, target);
    const lines = result.text.split("\n");
    if (lines.length !== nodes.length) return null;
    return { lines, detected: result.detected };
  } catch {
    return null;
  }
}

interface CacheEntry {
  text: string;
  detected?: string;
  at: number;
}
const translationCache = new Map<string, CacheEntry>();

function cacheKey(source: string, target: string, masked: string): string {
  return `${source}>${target}:${masked}`;
}

function cacheGet(key: string): CacheEntry | null {
  const hit = translationCache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit;
  if (hit) translationCache.delete(key);
  return null;
}

function cacheSet(key: string, entry: CacheEntry): void {
  if (translationCache.size >= CACHE_MAX) {
    const oldest = translationCache.keys().next().value;
    if (oldest) translationCache.delete(oldest);
  }
  translationCache.set(key, entry);
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await fn(items[index] as T);
      }
    },
  );
  await Promise.all(workers);
  return results;
}

export async function translateHandler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ error: "POST only" }, { status: 405 });
  }
  let body: { segments?: unknown; source?: unknown; target?: unknown } | null = null;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const segments = body?.segments;
  const source = typeof body?.source === "string" ? body.source : "auto";
  const target = typeof body?.target === "string" ? body.target : "en";

  if (!Array.isArray(segments) || segments.length === 0) {
    return Response.json({ error: "segments must be a non-empty array" }, { status: 400 });
  }
  if (segments.length > MAX_SEGMENTS) {
    return Response.json({ error: `Too many segments (max ${MAX_SEGMENTS}).` }, { status: 413 });
  }
  if (segments.some((s) => typeof s !== "string" || s.length > MAX_SEGMENT_CHARS)) {
    return Response.json(
      { error: `Each segment must be a string of at most ${MAX_SEGMENT_CHARS} characters.` },
      { status: 400 },
    );
  }
  const totalChars = (segments as string[]).reduce((sum, s) => sum + s.length, 0);
  if (totalChars > MAX_TOTAL_CHARS) {
    return Response.json(
      { error: `Total text exceeds ${MAX_TOTAL_CHARS} characters per request.` },
      { status: 413 },
    );
  }
  if (source !== "auto" && !SOURCE_LANGUAGE_CODES.has(source)) {
    return Response.json({ error: `Unknown source language: ${source}` }, { status: 400 });
  }
  if (!SOURCE_LANGUAGE_CODES.has(target) || target === source) {
    return Response.json({ error: `Invalid target language: ${target}` }, { status: 400 });
  }

  const started = performance.now();

  // 1) Mask tokens per segment. Masked text doubles as the dedupe + cache key
  //    (masking is deterministic, so identical masked text = identical original).
  //    Edge whitespace is stripped before translation and re-attached after —
  //    the provider trims queries, and losing those spaces glues adjacent
  //    inline tags together ("en <strong>x</strong> stipend" → "enxstipend").
  const maskedByKey = new Map<string, string>();
  const segmentKeys: string[] = [];
  const segmentEdges: { lead: string; tail: string }[] = [];
  for (const segment of segments as string[]) {
    const split = splitEdgeWhitespace(segment);
    const { masked } = maskProtectedTokens(split.core);
    const key = cacheKey(source, target, masked);
    segmentKeys.push(key);
    segmentEdges.push({ lead: split.lead, tail: split.tail });
    if (!maskedByKey.has(key)) maskedByKey.set(key, masked);
  }

  // 2) Pure-placeholder segments pass through without any provider call.
  const pending: string[] = [];
  for (const [key, masked] of maskedByKey) {
    if (cacheGet(key)) continue;
    if (!/\p{L}/u.test(masked)) {
      cacheSet(key, { text: masked, at: Date.now() });
      continue;
    }
    pending.push(key);
  }

  // 3) Group pending masked texts into newline-joined batches (≤3200 chars).
  const batches: string[][] = [];
  let current: string[] = [];
  let currentChars = 0;
  for (const key of pending) {
    const text = maskedByKey.get(key) as string;
    if (current.length >= 40 || (currentChars + text.length > 3200 && current.length > 0)) {
      batches.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(text);
    currentChars += text.length;
  }
  if (current.length > 0) batches.push(current);

  let detected: string | null = null;
  let failedCount = 0;
  const failedKeys = new Set<string>();
  await mapWithConcurrency(batches, CONCURRENCY, async (batch) => {
    const aligned = await translateJoinedBatch(batch, source, target);
    if (aligned) {
      batch.forEach((masked, i) => {
        const { restore } = maskProtectedTokens(masked);
        cacheSet(cacheKey(source, target, masked), {
          text: restore(aligned.lines[i] as string),
          at: Date.now(),
        });
      });
      if (aligned.detected && !detected) detected = aligned.detected;
      return;
    }
    for (const masked of batch) {
      const { restore } = maskProtectedTokens(masked);
      try {
        const result = await translateSingle(masked, source, target);
        cacheSet(cacheKey(source, target, masked), {
          text: restore(result.text),
          detected: result.detected,
          at: Date.now(),
        });
        if (result.detected && !detected) detected = result.detected;
      } catch {
        failedKeys.add(masked);
      }
    }
  });
  failedCount = failedKeys.size;

  // 5) Assemble: cache hits → translation with original edge whitespace
  //    restored, misses → original text intact.
  const results = (segments as string[]).map((segment, index) => {
    const key = segmentKeys[index] as string;
    const hit = cacheGet(key);
    if (hit) return joinEdgeWhitespace(segmentEdges[index] as { lead: string; tail: string }, hit.text);
    failedCount += 1;
    return segment;
  });

  if (failedCount > 0 && failedCount >= (segments as string[]).length) {
    return Response.json(
      {
        error:
          "Translation provider is rate-limiting right now — press Translate again in a moment (already-translated blocks are cached).",
      },
      { status: 502 },
    );
  }

  return Response.json({
    segments: results,
    detected,
    failedCount,
    provider: "google-gtx",
    ms: Math.round(performance.now() - started),
  });
}

export const SUPPORTED_LANGUAGES = LANGUAGES;
