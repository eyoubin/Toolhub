import {
  ipToNumber,
  numberToIp,
  parseInput,
} from "../../ip-range-lookup/engine/ip";

/**
 * Expand pasted text (IPv4s, CIDRs, ranges) into a capped list of addresses.
 * IPv6 single addresses pass through untouched (Engine A resolves their PTR
 * natively); IPv6 CIDR ranges are rejected — expanding one is enormous.
 */

const LOOSE_IPV6 = /^[0-9a-f]{1,4}(?::[0-9a-f]{0,4}){1,7}:?(?:%\w+)?$/i;

function looksLikeIPv6(token: string): boolean {
  return token.includes(":") && LOOSE_IPV6.test(token);
}

export function expandIps(text: string, maxIps: number): {
  ips: string[];
  invalid: { raw: string; reason: string }[];
  truncated: boolean;
} {
  const ips: string[] = [];
  const invalid: { raw: string; reason: string }[] = [];
  const seen = new Set<string>();
  let truncated = false;

  const tokens = text
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  // IPv6 single addresses pass through; everything else goes to the v4 engine.
  const v4Tokens: string[] = [];
  for (const token of tokens) {
    if (looksLikeIPv6(token)) {
      if (seen.has(token.toLowerCase())) continue;
      if (ips.length >= maxIps) {
        truncated = true;
        break;
      }
      seen.add(token.toLowerCase());
      ips.push(token);
      continue;
    }
    v4Tokens.push(token);
  }

  if (v4Tokens.length > 0) {
    const parsed = parseInput(v4Tokens.join("\n"));
    invalid.push(...parsed.invalid);
    for (const block of parsed.valid) {
      const start = ipToNumber(block.first);
      const end = ipToNumber(block.last);
      if (start === null || end === null) continue;
      for (let n = start; n <= end; n++) {
        if (ips.length >= maxIps) {
          truncated = true;
          break;
        }
        const ip = numberToIp(n);
        if (!seen.has(ip)) {
          seen.add(ip);
          ips.push(ip);
        }
      }
      if (truncated) break;
    }
  }

  return { ips, invalid, truncated };
}
