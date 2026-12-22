/** Public DNS blocklists queried for the sender reputation report. */
export interface Dnsbl {
  zone: string;
  name: string;
  info: string;
  /** Official per-IP lookup page — surfaced when a DNS query is rejected. */
  checkUrl?: (ip: string) => string;
}

export const DNSBLS: readonly Dnsbl[] = [
  {
    zone: "zen.spamhaus.org",
    name: "Spamhaus ZEN",
    info: "Spam sources, hijacked and dropped space",
    checkUrl: (ip) => `https://check.spamhaus.org/results/ip/${ip}/`,
  },
  { zone: "b.barracudacentral.org", name: "Barracuda", info: "Poor reputation, spam & worm sources" },
  { zone: "bl.spamcop.net", name: "SpamCop", info: "Recent spam-reporting sources" },
  { zone: "dnsbl.sorbs.net", name: "SORBS", info: "Spam, hijacked and dynamic ranges" },
  { zone: "dnsbl.uceprotect.net", name: "UCEPROTECT L1", info: "Level-1 spam sources" },
  { zone: "psbl.surriel.com", name: "PSBL", info: "Passive spam block list" },
  { zone: "ips.backscatterer.org", name: "Backscatterer", info: "Backscatter sources" },
];

/** Spamhaus's documented self-test query: must answer 127.0.0.2 when the
 * resolver is authorized. Any other answer means real queries are useless. */
export const SPAMHAUS_CANARY = "2.0.0.127";

/** Reverse the four octets for a DNSBL query (a.b.c.d → d.c.b.a.zone). */
export function reverseForZone(ip: string, zone: string): string | null {
  const parts = ip.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) {
    return null;
  }
  return `${parts[3]}.${parts[2]}.${parts[1]}.${parts[0]}.${zone}`;
}

/**
 * 127.255.255.x is a query-REJECTION code (Spamhaus documents it), not a
 * listing: the blocklist refused the DNS query — typically because it came
 * from a public or otherwise unauthorized resolver. Treating these codes
 * as "listed" produces false positives (an IP with "no issues" on the
 * official lookup would show as listed).
 */
export function isRejectionCode(code: string): boolean {
  return code.startsWith("127.255.255.");
}

export function rejectionMeaning(code: string): string {
  if (code === "127.255.255.252") return "query via public/open resolver — refused";
  if (code === "127.255.255.253") return "query via open relay resolver — refused";
  if (code === "127.255.255.254") return "query via unauthorized resolver — refused";
  if (code === "127.255.255.255") return "query rate exceeded — refused";
  return "query refused by the blocklist";
}

/** Human meaning of common 127.0.0.x return codes. */
export function codeMeaning(zone: string, code: string): string {
  if (zone.includes("spamhaus")) {
    if (code === "127.0.0.2") return "listed as spam source (SBL)";
    if (code === "127.0.0.3") return "listed as dropped space (CSS)";
    if (code === "127.0.0.4") return "listed as hijacked space (XBL)";
    if (code === "127.0.0.10" || code === "127.0.0.11") return "ISP/dynamic IP (PBL)";
  }
  if (zone === "dnsbl.sorbs.net") {
    if (code === "127.0.0.2") return "spam source";
    if (code === "127.0.0.6") return "hijacked space";
    if (code === "127.0.0.10") return "dynamic IP";
  }
  return "listed";
}

export interface CodeClassification {
  listed: boolean;
  blocked: boolean;
  meaning: string;
}

/** Split a zone answer into real listings vs query rejections. Real
 * listings win when both appear; rejections alone are never "listed". */
export function classifyCodes(zone: string, codes: string[]): CodeClassification {
  const listings = codes.filter((c) => !isRejectionCode(c));
  const rejections = codes.filter((c) => isRejectionCode(c));
  if (listings.length > 0) {
    return { listed: true, blocked: false, meaning: codeMeaning(zone, listings[0] as string) };
  }
  if (rejections.length > 0) {
    return {
      listed: false,
      blocked: true,
      meaning: rejectionMeaning(rejections[0] as string),
    };
  }
  return { listed: false, blocked: false, meaning: "" };
}
