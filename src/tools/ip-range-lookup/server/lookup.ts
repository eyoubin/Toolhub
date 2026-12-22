import { parseCidr } from "../engine/ip";

/**
 * RIPEstat proxy for IP range lookups. Free, key-less API; results cached
 * in-memory for 6 hours and paced with retries so we stay inside the
 * rate limits. IPs are sent here only when the user presses Lookup —
 * the tool discloses this (RIPEstat is the authoritative data source).
 */

const MAX_PREFIXES_PER_REQUEST = 64;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_MAX = 5000;

interface CacheEntry {
  row: LookupRow;
  at: number;
}

const cache = new Map<string, CacheEntry>();

export interface LookupRow {
  prefix: string;
  asn: number | null;
  holder: string;
  country: string;
  announced: boolean;
  website?: string;
  error?: string;
}

/** Provider websites come from PeeringDB, keyed by ASN; they rarely change. */
const WEBSITE_TTL_MS = 24 * 60 * 60 * 1000;
const websiteCache = new Map<string, { website: string; at: number }>();

async function lookupWebsite(asn: number): Promise<string> {
  const cached = websiteCache.get(String(asn));
  if (cached && Date.now() - cached.at < WEBSITE_TTL_MS) return cached.website;
  let website = "";
  try {
    const res = await fetch(
      `https://www.peeringdb.com/api/net?asn=${asn}`,
      {
        headers: { "User-Agent": "ToolHub/1.0", Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (res.ok) {
      const data = (await res.json()) as {
        data?: { website?: string }[];
      };
      website = data.data?.[0]?.website ?? "";
    }
  } catch {
    website = "";
  }
  if (websiteCache.size >= CACHE_MAX) {
    const oldest = websiteCache.keys().next().value;
    if (oldest) websiteCache.delete(oldest);
  }
  websiteCache.set(String(asn), { website, at: Date.now() });
  return website;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function ripestat(dataCall: string, resource: string): Promise<unknown> {
  const url =
    `https://stat.ripe.net/data/${dataCall}/data.json` +
    `?resource=${encodeURIComponent(resource)}&sourceapp=toolhub`;
  let lastError: Error = new Error("lookup failed");
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "ToolHub/1.0" },
        signal: AbortSignal.timeout(15_000),
      });
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`RIPEstat returned ${res.status}`);
        await delay(700 * Math.pow(2.2, attempt));
        continue;
      }
      if (!res.ok) {
        throw new Error(`RIPEstat returned ${res.status}`);
      }
      return await res.json();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (/timeout|network|fetch/i.test(lastError.message)) {
        await delay(700 * Math.pow(2.2, attempt));
        continue;
      }
      throw lastError;
    }
  }
  throw lastError;
}

async function lookupPrefix(prefix: string): Promise<LookupRow> {
  const row: LookupRow = {
    prefix,
    asn: null,
    holder: "",
    country: "",
    announced: false,
  };

  const overview = (await ripestat("prefix-overview", prefix)) as {
    data?: { asns?: { asn: number; holder: string }[] };
  };
  const asnEntry = overview.data?.asns?.[0];
  if (asnEntry) {
    row.announced = true;
    row.asn = asnEntry.asn;
    row.holder = asnEntry.holder ?? "";
  }

  try {
    // RIPEstat's geolocation dataset is unreliable — whois RIR records
    // carry the registration country (what the classic tools show).
    const whois = (await ripestat("whois", prefix)) as {
      data?: { records?: { key?: string; value?: string }[][] };
    };
    for (const group of whois.data?.records ?? []) {
      for (const record of group) {
        if (record.key?.toLowerCase() === "country" && record.value) {
          row.country = record.value.toLowerCase();
          break;
        }
      }
      if (row.country) break;
    }
  } catch {
    // Country is optional — leave empty on failure.
  }

  return row;
}

async function lookupWithCache(prefix: string): Promise<LookupRow> {
  const cached = cache.get(prefix);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.row;
  }
  const row = await lookupPrefix(prefix);
  if (row.asn !== null) {
    row.website = await lookupWebsite(row.asn);
  }
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(prefix, { row, at: Date.now() });
  return row;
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

export async function ipRangeLookupHandler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ error: "POST only" }, { status: 405 });
  }
  let body: { prefixes?: unknown } | null = null;
  try {
    body = (await req.json()) as { prefixes?: unknown };
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const prefixes = body?.prefixes;
  if (!Array.isArray(prefixes) || prefixes.length === 0) {
    return Response.json({ error: "prefixes must be a non-empty array" }, { status: 400 });
  }
  if (prefixes.length > MAX_PREFIXES_PER_REQUEST) {
    return Response.json(
      { error: `Max ${MAX_PREFIXES_PER_REQUEST} prefixes per request` },
      { status: 413 },
    );
  }
  const normalized: string[] = [];
  for (const candidate of prefixes) {
    if (typeof candidate !== "string") {
      return Response.json({ error: "prefixes must be strings" }, { status: 400 });
    }
    const parsed = parseCidr(candidate);
    if (!parsed) {
      return Response.json({ error: `Invalid prefix: ${candidate}` }, { status: 400 });
    }
    normalized.push(parsed.cidr);
  }

  const started = performance.now();
  try {
    const results = await mapWithConcurrency(normalized, 3, lookupWithCache);
    return Response.json({
      results,
      ms: Math.round(performance.now() - started),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Lookup failed";
    return Response.json({ error: message }, { status: 502 });
  }
}
