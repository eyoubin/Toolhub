import {
  normalizeDomain,
  type DiscoveredDomain,
  type ProviderAdapter,
} from "./types";

const TIMEOUT_MS = 10_000;

async function fetchJson(
  url: string,
  headers: Record<string, string> = {},
): Promise<unknown> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; ToolHub/1.0)", ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`status ${res.status}`);
  return res.json();
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; ToolHub/1.0)" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`status ${res.status}`);
  return res.text();
}

function collectStrings(data: unknown, fields: string[]): string[] {
  const out: string[] = [];
  const obj = (data ?? {}) as Record<string, unknown>;
  for (const field of fields) {
    const values = obj[field];
    if (Array.isArray(values)) {
      for (const v of values) {
        if (typeof v === "string" && v) out.push(normalizeDomain(v));
      }
    }
  }
  const nested = obj.data;
  if (Array.isArray(nested)) {
    for (const item of nested) {
      if (item && typeof item === "object") {
        const rec = item as Record<string, unknown>;
        for (const field of fields) {
          const values = rec[field];
          if (Array.isArray(values)) {
            for (const v of values) {
              if (typeof v === "string" && v) out.push(normalizeDomain(v));
            }
          }
        }
      }
    }
  }
  return out;
}

// ---- Shodan InternetDB (free, no key) ----
export const internetdbAdapter: ProviderAdapter = {
  id: "shodan-internetdb",
  label: "Shodan InternetDB",
  kind: "reverse-ip",
  requiresKey: false,
  available: () => true,
  async lookup(ip) {
    const started = performance.now();
    try {
      const data = await fetchJson(`https://internetdb.shodan.io/${ip}`);
      const domains = [...new Set(collectStrings(data, ["hostnames", "domains"]))];
      return {
        domains: domains.map((domain) => ({ domain, source: this.id })),
        ms: performance.now() - started,
      };
    } catch (error) {
      return {
        domains: [],
        error: error instanceof Error ? error.message : String(error),
        ms: performance.now() - started,
      };
    }
  },
};

// ---- AlienVault OTX passive DNS (free; OTX_API_KEY raises rate limits) ----
interface OtxEntry {
  hostname?: string;
  address?: string;
  first?: string;
  last?: string;
}

export const otxAdapter: ProviderAdapter = {
  id: "otx-passive-dns",
  label: "OTX Passive DNS",
  kind: "passive-dns",
  requiresKey: false,
  available: () => true,
  async lookup(ip) {
    const started = performance.now();
    try {
      const apiKey = process.env.OTX_API_KEY;
      const data = (await fetchJson(
        `https://otx.alienvault.com/api/v1/indicators/IPv4/${ip}/passive_dns`,
        apiKey ? { "X-OTX-API-KEY": apiKey } : {},
      )) as { passive_dns?: OtxEntry[] };
      const entries = data.passive_dns ?? [];
      const seen = new Map<string, DiscoveredDomain>();
      for (const entry of entries) {
        const domain = normalizeDomain(entry.hostname ?? "");
        if (!domain) continue;
        const existing = seen.get(domain);
        if (!existing) {
          seen.set(domain, {
            domain,
            source: this.id,
            firstSeen: entry.first,
            lastSeen: entry.last,
          });
        } else {
          // Keep the widest observed window.
          if (entry.first && (!existing.firstSeen || entry.first < existing.firstSeen)) {
            existing.firstSeen = entry.first;
          }
          if (entry.last && (!existing.lastSeen || entry.last > existing.lastSeen)) {
            existing.lastSeen = entry.last;
          }
        }
      }
      return {
        domains: [...seen.values()],
        ms: performance.now() - started,
      };
    } catch (error) {
      return {
        domains: [],
        error: error instanceof Error ? error.message : String(error),
        ms: performance.now() - started,
      };
    }
  },
};

// ---- HackerTarget reverse IP (free, rate-limited) ----
function parseHackerTarget(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed || /error|exceed|invalid/i.test(trimmed)) return [];
  return trimmed
    .split(/\r?\n/)
    .map((l) => normalizeDomain(l))
    .filter((l) => l.includes("."));
}

export const hackertargetAdapter: ProviderAdapter = {
  id: "hackertarget",
  label: "HackerTarget",
  kind: "reverse-ip",
  requiresKey: false,
  available: () => true,
  async lookup(ip) {
    const started = performance.now();
    try {
      const text = await fetchText(
        `https://api.hackertarget.com/reverseiplookup/?q=${ip}`,
      );
      const domains = [...new Set(parseHackerTarget(text))];
      return {
        domains: domains.map((domain) => ({ domain, source: this.id })),
        ms: performance.now() - started,
      };
    } catch (error) {
      return {
        domains: [],
        error: error instanceof Error ? error.message : String(error),
        ms: performance.now() - started,
      };
    }
  },
};
