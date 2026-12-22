import {
  normalizeDomain,
  type DiscoveredDomain,
  type ProviderAdapter,
  type ProviderLookup,
} from "./types";

const TIMEOUT_MS = 15_000;

async function fetchJson(
  url: string,
  headers: Record<string, string>,
): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`status ${res.status}`);
  return res.json();
}

async function fetchJsonPost(
  url: string,
  headers: Record<string, string>,
  body: unknown,
): Promise<unknown> {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`status ${res.status}`);
  return res.json();
}

/**
 * Recursively pull candidate domain strings out of an arbitrary provider
 * JSON shape: scans arrays/objects for "domain"-like keys and bare strings.
 * Defensive by design — third-party response shapes change without notice.
 */
export function extractDomains(data: unknown, depth = 0): DiscoveredDomain[] {
  if (depth > 6) return [];
  const out = new Map<string, DiscoveredDomain>();
  if (typeof data === "string") {
    const domain = normalizeDomain(data);
    if (domain.includes(".")) out.set(domain, { domain, source: "" });
    return [...out.values()];
  }
  if (Array.isArray(data)) {
    for (const item of data) {
      for (const found of extractDomains(item, depth + 1)) {
        if (!out.has(found.domain)) out.set(found.domain, found);
      }
    }
    return [...out.values()];
  }
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    const domainish =
      (typeof obj.domain === "string" && obj.domain) ||
      (typeof obj.name === "string" && obj.name.includes(".") && obj.name) ||
      (typeof obj.hostname === "string" && obj.hostname) ||
      (typeof obj.rrname === "string" && obj.rrname) ||
      null;
    if (domainish) {
      const domain = normalizeDomain(domainish);
      if (domain.includes(".")) {
        const epochToIso = (v: unknown) =>
          typeof v === "number"
            ? new Date(v * 1000).toISOString()
            : typeof v === "string"
              ? v
              : undefined;
        const first =
          epochToIso(obj.first_seen) ?? epochToIso(obj.time_first);
        const last = epochToIso(obj.last_seen) ?? epochToIso(obj.time_last);
        out.set(domain, { domain, source: "", firstSeen: first, lastSeen: last });
      }
    }
    for (const value of Object.values(obj)) {
      if (value && typeof value === "object") {
        for (const found of extractDomains(value, depth + 1)) {
          if (!out.has(found.domain)) out.set(found.domain, found);
        }
      }
    }
  }
  return [...out.values()];
}

function withSource(
  domains: DiscoveredDomain[],
  id: string,
): DiscoveredDomain[] {
  return domains.map((d) => ({ ...d, source: id }));
}

// ---- SecurityTrails (requires SECURITYTRAILS_API_KEY) ----
// Uses the /v1/domain/{ptr}/subdomains endpoint — works on starter credits:
// expands the PTR hostname's subdomains, then the verification engine checks
// which of them currently point at the target IP. When no PTR exists, falls
// back to the plan-gated search/list endpoint (may 403 on starter plans).
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const securityTrailsAdapter: ProviderAdapter = {
  id: "securitytrails",
  label: "SecurityTrails",
  kind: "reverse-ip",
  requiresKey: true,
  keyEnv: "SECURITYTRAILS_API_KEY",
  available: () => Boolean(process.env.SECURITYTRAILS_API_KEY),
  async lookup(ip, context): Promise<ProviderLookup> {
    const started = performance.now();
    const key = process.env.SECURITYTRAILS_API_KEY ?? "";
    const ptrHost = context?.ptrs?.[0];

    if (ptrHost) {
      try {
        const data = (await fetchJson(
          `https://api.securitytrails.com/v1/domain/${encodeURIComponent(ptrHost)}/subdomains`,
          { APIKEY: key },
        )) as { subdomains?: string[] };
        const labels = data.subdomains ?? [];
        const domains = withSource(
          [ptrHost, ...labels.map((l) => `${l}.${ptrHost}`)]
            .map(normalizeDomain)
            .filter((d) => d !== `www.${ptrHost}`)
            .map((domain) => ({ domain, source: this.id })),
          this.id,
        );
        return { domains, ms: performance.now() - started };
      } catch (error) {
        return {
          domains: [],
          error: error instanceof Error ? error.message : String(error),
          ms: performance.now() - started,
        };
      }
    }

    // No PTR available — best effort on the plan-gated search endpoint.
    let lastError: Error = new Error("SecurityTrails lookup failed");
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const data = await fetchJsonPost(
          "https://api.securitytrails.com/v1/search/list",
          { apikey: key },
          { ipv4: ip },
        );
        const domains = withSource(extractDomains(data), this.id);
        return { domains, ms: performance.now() - started };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        if (/status 429/.test(lastError.message)) {
          await delay(5000 * (attempt + 1));
          continue;
        }
        if (/status 403/.test(lastError.message)) {
          lastError = new Error(
            "403 — reverse-IP search requires a SecurityTrails plan upgrade (starter packages exclude it)",
          );
        }
        break;
      }
    }
    return {
      domains: [],
      error: lastError.message,
      ms: performance.now() - started,
    };
  },
};

// ---- ViewDNS (requires VIEWDNS_API_KEY — paid API license) ----
export const viewdnsAdapter: ProviderAdapter = {
  id: "viewdns",
  label: "ViewDNS",
  kind: "reverse-ip",
  requiresKey: true,
  keyEnv: "VIEWDNS_API_KEY",
  available: () => Boolean(process.env.VIEWDNS_API_KEY),
  async lookup(ip): Promise<ProviderLookup> {
    const started = performance.now();
    const key = process.env.VIEWDNS_API_KEY ?? "";
    try {
      const data = await fetchJson(
        `https://api.viewdns.info/reverseip/?host=${encodeURIComponent(ip)}&apikey=${encodeURIComponent(key)}&output=json`,
        {},
      );
      const domains = withSource(extractDomains(data), this.id);
      return { domains, ms: performance.now() - started };
    } catch (error) {
      return {
        domains: [],
        error: error instanceof Error ? error.message : String(error),
        ms: performance.now() - started,
      };
    }
  },
};

// ---- Farsight DNSDB v2 (requires DNSDB_API_KEY) — passive DNS with timestamps ----
interface DnsdbRecord {
  obj?: {
    rrname?: string;
    rrtype?: string;
    time_first?: number;
    time_last?: number;
  };
}

export const dnsdbAdapter: ProviderAdapter = {
  id: "dnsdb",
  label: "Farsight DNSDB",
  kind: "passive-dns",
  requiresKey: true,
  keyEnv: "DNSDB_API_KEY",
  available: () => Boolean(process.env.DNSDB_API_KEY),
  async lookup(ip): Promise<ProviderLookup> {
    const started = performance.now();
    const key = process.env.DNSDB_API_KEY ?? "";
    try {
      const res = await fetch(
        `https://api.dnsdb.info/dnsdb/v2/lookup/rdata/ip/${encodeURIComponent(ip)}`,
        {
          headers: { "X-API-Key": key, Accept: "application/x-ndjson" },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        } as RequestInit,
      );
      if (!res.ok) throw new Error(`status ${res.status}`);
      const body = await res.text();
      const seen = new Map<string, DiscoveredDomain>();
      for (const line of body.split("\n")) {
        if (!line.trim() || line.trim() === "{}") continue;
        try {
          const record = JSON.parse(line) as DnsdbRecord;
          const obj = record.obj;
          if (!obj?.rrname || !obj.rrtype) continue;
          const rrtype = obj.rrtype.toUpperCase();
          if (rrtype !== "A" && rrtype !== "AAAA") continue;
          const domain = normalizeDomain(obj.rrname);
          if (!domain.includes(".")) continue;
          const first = obj.time_first
            ? new Date(obj.time_first * 1000).toISOString()
            : undefined;
          const last = obj.time_last
            ? new Date(obj.time_last * 1000).toISOString()
            : undefined;
          const existing = seen.get(domain);
          if (!existing) {
            seen.set(domain, {
              domain,
              source: this.id,
              firstSeen: first,
              lastSeen: last,
            });
          } else {
            if (first && (!existing.firstSeen || first < existing.firstSeen)) {
              existing.firstSeen = first;
            }
            if (last && (!existing.lastSeen || last > existing.lastSeen)) {
              existing.lastSeen = last;
            }
          }
        } catch {
          // skip malformed NDJSON lines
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
