/** Shared contracts for the IP-intelligence provider adapters. */

export interface DiscoveredDomain {
  domain: string;
  /** Provider id that discovered this domain. */
  source: string;
  firstSeen?: string;
  lastSeen?: string;
}

export interface ProviderLookup {
  domains: DiscoveredDomain[];
  error?: string;
  ms: number;
}

export interface ProviderAdapter {
  id: string;
  label: string;
  kind: "reverse-ip" | "passive-dns";
  /** Whether the required API key is configured. */
  available(): boolean;
  requiresKey: boolean;
  keyEnv?: string;
  /** Context lets adapters use other engines' results (e.g. PTR hostnames). */
  lookup(ip: string, context?: { ptrs?: string[] }): Promise<ProviderLookup>;
}

export type ProviderStatusState = "ok" | "empty" | "error" | "needs-key" | "skipped";

export interface ProviderStatus {
  id: string;
  label: string;
  kind: ProviderAdapter["kind"];
  status: ProviderStatusState;
  resultCount: number;
  error?: string;
  ms: number;
}

/** Collapse whitespace, lowercase, strip one trailing dot. */
export function normalizeDomain(domain: string): string {
  return domain.trim().toLowerCase().replace(/\.$/, "");
}
