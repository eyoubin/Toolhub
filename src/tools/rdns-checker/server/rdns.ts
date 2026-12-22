import { parseCidr, parseInput, numberToIp, ipToNumber } from "../../ip-range-lookup/engine/ip";
import { lookupPtr, expandIPv6 } from "./providers/ptr";
import {
  hackertargetAdapter,
  internetdbAdapter,
  otxAdapter,
} from "./providers/free-providers";
import {
  dnsdbAdapter,
  securityTrailsAdapter,
  viewdnsAdapter,
} from "./providers/keyed-providers";
import { aggregateDomains } from "./aggregate";
import { TTLCache } from "./cache";
import type {
  DiscoveredDomain,
  ProviderAdapter,
  ProviderLookup,
  ProviderStatus,
} from "./providers/types";

/**
 * ProviderManager — wires Engine A (PTR), Engine B (reverse-IP providers),
 * Engine C (passive-DNS providers), the verification pass and aggregation
 * into a single per-IP intelligence report.
 */

const MAX_IPS_PER_REQUEST = 512;
const CONCURRENCY = 15;
const INTEL_MAX_IPS = 10; // reverse-IP/passive-DNS providers per run (free quotas)

// ---- Provider registry (Engine B + C adapters) ----
const PROVIDERS: ProviderAdapter[] = [
  internetdbAdapter,
  hackertargetAdapter,
  otxAdapter,
  dnsdbAdapter,
  viewdnsAdapter,
  securityTrailsAdapter,
];

const providerCache = new TTLCache<ProviderLookup>(24 * 60 * 60 * 1000, 3000);

async function providerLookup(
  adapter: ProviderAdapter,
  ip: string,
  context?: { ptrs?: string[] },
): Promise<ProviderLookup> {
  const key = `${adapter.id}:${ip}`;
  const cached = providerCache.get(key);
  if (cached) return cached;
  const lookup = await adapter.lookup(ip, context);
  providerCache.set(key, lookup);
  return lookup;
}

// ---- Input expansion (v4 CIDRs/ranges + v6 single addresses) ----
const IPV6_RE = /^[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){1,7}:?(?:$|%)/i;

function expandTargets(text: string, maxTargets: number): {
  targets: string[];
  invalid: { raw: string; reason: string }[];
  truncated: boolean;
} {
  const targets: string[] = [];
  const invalid: { raw: string; reason: string }[] = [];
  let truncated = false;
  const seen = new Set<string>();

  const tokens = text
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  for (const token of tokens) {
    if (token.includes(":")) {
      // IPv6 single address (loose shape check; server validates strictly).
      if (!IPV6_RE.test(token) || token.split("::").length > 2) {
        invalid.push({ raw: token, reason: "invalid IPv6 address" });
        continue;
      }
      if (targets.length >= maxTargets) {
        truncated = true;
        break;
      }
      if (!seen.has(token.toLowerCase())) {
        seen.add(token.toLowerCase());
        targets.push(token);
      }
      continue;
    }
    // IPv4 path: reuse the tested engine (CIDRs + ranges + single IPs).
    const parsed = parseInput(token);
    if (parsed.invalid.length > 0) invalid.push(...parsed.invalid);
    for (const block of parsed.valid) {
      const start = ipToNumber(block.first);
      const end = ipToNumber(block.last);
      if (start === null || end === null) continue;
      for (let n = start; n <= end; n++) {
        if (targets.length >= maxTargets) {
          truncated = true;
          break;
        }
        const ip = numberToIp(n);
        if (!seen.has(ip)) {
          seen.add(ip);
          targets.push(ip);
        }
      }
      if (truncated) break;
    }
    if (truncated) break;
  }
  return { targets, invalid, truncated };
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

export interface IntelDomain {
  domain: string;
  sources: string[];
  status: "CURRENT" | "HISTORICAL" | "UNVERIFIED" | "PTR";
  current: boolean;
  firstSeen?: string;
  lastSeen?: string;
  addresses: string[];
}

export interface IntelReport {
  ip: string;
  domains: IntelDomain[];
  providerStatus: ProviderStatus[];
}

export async function rdnsCheckerHandler(req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return Response.json({ error: "POST only" }, { status: 405 });
  }
  let body: { ips?: unknown; text?: unknown } | null = null;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // Two input shapes: pre-expanded `ips[]` from the client engine, or raw
  // `text` (IPs/CIDRs/ranges) expanded server-side via expandTargets.
  let normalized: string[] = [];
  if (typeof body?.text === "string" && body.text.trim()) {
    const expanded = expandTargets(body.text, MAX_IPS_PER_REQUEST);
    normalized = expanded.targets;
  } else if (Array.isArray(body?.ips) && body.ips.length > 0) {
    if (body.ips.length > MAX_IPS_PER_REQUEST) {
      return Response.json(
        { error: `Max ${MAX_IPS_PER_REQUEST} IPs per request` },
        { status: 413 },
      );
    }
    for (const candidate of body.ips) {
      if (typeof candidate !== "string") {
        return Response.json({ error: "ips must be strings" }, { status: 400 });
      }
      // IPv4 (exact /32) or IPv6 single address.
      const v4 = parseCidr(candidate);
      if (v4 && v4.prefix === 32) {
        normalized.push(v4.first);
        continue;
      }
      if (includesColon(candidate) && expandIPv6(candidate)) {
        normalized.push(candidate);
        continue;
      }
      return Response.json(
        { error: `Invalid IP address: ${candidate}` },
        { status: 400 },
      );
    }
  } else {
    return Response.json({ error: "Provide ips[] or text" }, { status: 400 });
  }

  const started = performance.now();

  // ---- Engine A: PTR (all IPs, concurrent; v4 + v6 via system resolver) ----
  const ptrRows = await mapWithConcurrency(normalized, CONCURRENCY, async (ip) => {
    const result = await lookupPtr(ip);
    return { ip, ptrs: result.ptrs, status: result.status };
  });

  // ---- Engines B + C: reverse-IP / passive-DNS for the first N unique IPs ----
  const intelTargets = [...new Set(normalized)].slice(0, INTEL_MAX_IPS);
  const intelligence: IntelReport[] = [];

  await mapWithConcurrency(intelTargets, 2, async (ip) => {
    const providerStatus: ProviderStatus[] = [];
    const discoveries: DiscoveredDomain[] = [];
    const ptrRow = ptrRows.find((row) => row.ip === ip);
    const ptrs = ptrRow?.ptrs ?? [];

    await mapWithConcurrency(PROVIDERS, 3, async (adapter) => {
      const providerStarted = performance.now();
      if (!adapter.available()) {
        providerStatus.push({
          id: adapter.id,
          label: adapter.label,
          kind: adapter.kind,
          status: "needs-key",
          resultCount: 0,
          error: adapter.keyEnv
            ? `set ${adapter.keyEnv} to enable`
            : undefined,
          ms: 0,
        });
        return;
      }
      try {
        const lookup = await providerLookup(adapter, ip, { ptrs: ptrRow?.ptrs ?? [] });
        discoveries.push(...lookup.domains);
        providerStatus.push({
          id: adapter.id,
          label: adapter.label,
          kind: adapter.kind,
          status: lookup.error ? "error" : lookup.domains.length > 0 ? "ok" : "empty",
          resultCount: lookup.domains.length,
          error: lookup.error,
          ms: performance.now() - providerStarted,
        });
      } catch (error) {
        providerStatus.push({
          id: adapter.id,
          label: adapter.label,
          kind: adapter.kind,
          status: "error",
          resultCount: 0,
          error: error instanceof Error ? error.message : String(error),
          ms: performance.now() - providerStarted,
        });
      }
    });

    const domains = await aggregateDomains({
      ip,
      ptrs,
      discoveries,
      maxVerifications: 150,
    });

    intelligence.push({ ip, domains, providerStatus });
  });

  return Response.json({
    ptrRows,
    intelligence,
    ms: Math.round(performance.now() - started),
  });
}

function includesColon(value: string): boolean {
  return value.includes(":");
}
