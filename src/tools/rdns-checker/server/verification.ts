import { promises as dns } from "node:dns";

/**
 * Domain Verification Service — resolves a discovered domain's live A/AAAA
 * records and checks whether the target IP is among them.
 */

export type VerificationStatus = "CURRENT" | "HISTORICAL" | "UNVERIFIED";

export interface VerificationResult {
  status: VerificationStatus;
  addresses: string[];
}

export type ResolveAddresses = (domain: string) => Promise<string[]>;

export function systemResolveAddresses(domain: string): Promise<string[]> {
  // Resolve A and AAAA together — a single-stack domain legitimately fails
  // one family with ENOTFOUND, so only a hard failure on BOTH is fatal.
  return Promise.allSettled([
    dns.resolve4(domain),
    dns.resolve6(domain),
  ]).then((results) => {
    const addresses: string[] = [];
    let hardFailures = 0;
    let softFailures = 0;
    for (const result of results) {
      if (result.status === "fulfilled") {
        addresses.push(...result.value);
      } else {
        const code = (result.reason as NodeJS.ErrnoException)?.code ?? "";
        if (code === "ENOTFOUND" || code === "ENODATA") softFailures += 1;
        else hardFailures += 1;
      }
    }
    if (addresses.length === 0 && hardFailures > 0 && softFailures < 2) {
      throw new Error("DNS resolution failure");
    }
    return addresses;
  });
}

export async function verifyDomain(
  domain: string,
  ip: string,
  opts: { resolveAddresses?: ResolveAddresses; timeoutMs?: number } = {},
): Promise<VerificationResult> {
  const timeoutMs = opts.timeoutMs ?? 4000;
  const resolve =
    opts.resolveAddresses ?? systemResolveAddresses;
  try {
    const addresses = await Promise.race([
      resolve(domain),
      new Promise<string[]>((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), timeoutMs),
      ),
    ]);
    // Compare case-insensitively; IPv6 normalization is loose (lowercase).
    const target = ip.toLowerCase();
    const hit = addresses.some((address) => address.toLowerCase() === target);
    return {
      status: hit ? "CURRENT" : "HISTORICAL",
      addresses,
    };
  } catch {
    return { status: "UNVERIFIED", addresses: [] };
  }
}
