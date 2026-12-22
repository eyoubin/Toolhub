import {
  normalizeDomain,
  type DiscoveredDomain,
} from "./providers/types";
import {
  verifyDomain,
  type VerificationStatus,
  type ResolveAddresses,
} from "./verification";

/**
 * Result Aggregation Service — merges discoveries from all providers,
 * verifies live DNS per domain, and produces the unified per-IP dataset.
 */

export interface AggregatedDomain {
  domain: string;
  sources: string[];
  status: VerificationStatus | "PTR";
  /** True when a live DNS check confirms the domain still points at the IP. */
  current: boolean;
  firstSeen?: string;
  lastSeen?: string;
  addresses: string[];
}

export interface AggregationInput {
  /** IP being investigated. */
  ip: string;
  /** PTR hostnames (Engine A) — verified like everything else. */
  ptrs: string[];
  /** Discoveries from reverse-IP / passive-DNS providers (Engine B + C). */
  discoveries: DiscoveredDomain[];
  /** Injectable DNS resolver for the verification pass. */
  resolveAddresses?: ResolveAddresses;
  /** Upper bound on DNS verification queries per IP. */
  maxVerifications?: number;
}

export async function aggregateDomains(
  input: AggregationInput,
): Promise<AggregatedDomain[]> {
  const merged = new Map<
    string,
    {
      domain: string;
      sources: Set<string>;
      firstSeen?: string;
      lastSeen?: string;
    }
  >();

  for (const ptr of input.ptrs) {
    const domain = normalizeDomain(ptr);
    if (!domain) continue;
    const entry = merged.get(domain) ?? {
      domain,
      sources: new Set<string>(),
      firstSeen: undefined,
      lastSeen: undefined,
    };
    entry.sources.add("PTR");
    merged.set(domain, entry);
  }

  for (const finding of input.discoveries) {
    const domain = normalizeDomain(finding.domain);
    if (!domain) continue;
    const entry = merged.get(domain) ?? {
      domain,
      sources: new Set<string>(),
      firstSeen: undefined,
      lastSeen: undefined,
    };
    entry.sources.add(finding.source);
    if (finding.firstSeen && (!entry.firstSeen || finding.firstSeen < entry.firstSeen)) {
      entry.firstSeen = finding.firstSeen;
    }
    if (finding.lastSeen && (!entry.lastSeen || finding.lastSeen > entry.lastSeen)) {
      entry.lastSeen = finding.lastSeen;
    }
    merged.set(domain, entry);
  }

  const entries = [...merged.values()];
  const verifyLimit = input.maxVerifications ?? 150;
  const toVerify = entries.slice(0, verifyLimit);

  const results: AggregatedDomain[] = [];
  for (const entry of toVerify) {
    const verification = await verifyDomain(entry.domain, input.ip, {
      resolveAddresses: input.resolveAddresses,
    });
    results.push({
      domain: entry.domain,
      sources: [...entry.sources].sort(),
      status: verification.status,
      current: verification.status === "CURRENT",
      firstSeen: entry.firstSeen,
      lastSeen: entry.lastSeen,
      addresses: verification.addresses,
    });
  }
  // Anything beyond the verification cap stays UNVERIFIED.
  for (const entry of entries.slice(verifyLimit)) {
    results.push({
      domain: entry.domain,
      sources: [...entry.sources].sort(),
      status: "UNVERIFIED",
      current: false,
      firstSeen: entry.firstSeen,
      lastSeen: entry.lastSeen,
      addresses: [],
    });
  }

  // Current associations first, then alphabetical.
  results.sort((a, b) => {
    if (a.current !== b.current) return a.current ? -1 : 1;
    return a.domain.localeCompare(b.domain);
  });
  return results;
}
