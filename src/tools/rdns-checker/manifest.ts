import { ArrowDownUp } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const rdnsCheckerManifest = {
  slug: "rdns-checker",
  path: "/tools/rdns-checker",
  name: "rDNS Checker",
  description:
    "Resolve PTR records for IP addresses in a batch and augment a limited set with reverse-IP and passive-DNS intelligence.",
  collection: "network-dns",
  icon: ArrowDownUp,
  tags: [
    "rdns",
    "ptr",
    "reverse dns",
    "reverse ip",
    "passive dns",
    "ip",
    "dns",
    "hostname",
  ],
  actions: ["lookup", "analyze"],
  topics: ["network", "dns", "ip-addressing"],
  inputTypes: ["ip-address", "ip-range", "cidr"],
  outputTypes: ["dns-records", "report", "csv"],
  capabilities: ["batch", "cancel", "download", "progress", "structured-results"],
  status: {
    state: "beta",
    note: "Reverse-IP and passive-DNS coverage varies by provider, quota, and deployment configuration.",
  },
  layout: "wide-data",
  processing: {
    execution: "external-provider",
    summary:
      "IP addresses are sent to the ToolHub server for PTR queries and, for a limited subset, to enabled reverse-IP and passive-DNS providers. Candidate domains can be resolved again for verification.",
    dataSent: ["IP addresses", "Candidate domain names used for verification"],
    providers: [
      { name: "Shodan InternetDB", role: "Free hostname and domain intelligence" },
      { name: "HackerTarget", role: "Free reverse-IP lookup" },
      { name: "AlienVault OTX", role: "Passive-DNS observations" },
      { name: "Farsight DNSDB", role: "Optional passive-DNS observations" },
      { name: "SecurityTrails", role: "Optional reverse-IP intelligence" },
      { name: "ViewDNS", role: "Optional reverse-IP intelligence" },
    ],
    retention: {
      app: "memory-cache",
      details:
        "Provider lookups can remain in the server's in-memory cache for up to 24 hours; the cache is not durable.",
      providerControlled: true,
    },
  },
  relatedTools: ["dns-lookup", "ip-range-lookup", "sender-score"],
  releasedAt: "2026-11-05",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "IP addresses per request", value: "512" },
    { label: "Provider-enriched addresses", value: "First 10" },
  ],
  seoMeta: {
    title: "rDNS Checker — reverse DNS and IP intelligence",
    description:
      "Batch-resolve PTR records for IPs, CIDRs, and ranges, with optional reverse-IP and passive-DNS provider context.",
    primaryKeyword: "rdns checker",
    keywords: [
      "rdns checker",
      "reverse dns lookup",
      "ptr lookup",
      "reverse ip lookup",
      "batch dns",
    ],
    canonicalPath: "/tools/rdns-checker",
    indexable: false,
  },
} satisfies ToolDescriptor;
