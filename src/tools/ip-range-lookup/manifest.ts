import { Network } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const ipRangeLookupManifest = {
  slug: "ip-range-lookup",
  path: "/tools/ip-range-lookup",
  name: "IP Range Lookup",
  description:
    "Split IPv4 addresses, CIDRs, or ranges into subnet chunks and resolve announcing ASN, holder, country, and provider website data.",
  collection: "network-dns",
  icon: Network,
  tags: [
    "ip",
    "cidr",
    "range",
    "asn",
    "whois",
    "ripestat",
    "subnet",
    "geolocation",
    "bgp",
  ],
  actions: ["lookup", "analyze"],
  topics: ["network", "ip-addressing", "data"],
  inputTypes: ["ip-address", "ip-range", "cidr"],
  outputTypes: ["report", "csv"],
  capabilities: ["batch", "download", "progress", "structured-results"],
  status: { state: "stable" },
  layout: "wide-data",
  processing: {
    execution: "external-provider",
    summary:
      "Selected IPv4 prefixes are sent through the ToolHub server to RIPEstat; discovered ASNs can also be sent to PeeringDB for network website data.",
    dataSent: ["IPv4 prefixes", "Discovered autonomous system numbers"],
    providers: [
      { name: "RIPEstat", role: "ASN, holder, announcement, and registration data" },
      { name: "PeeringDB", role: "Network website data" },
    ],
    retention: {
      app: "memory-cache",
      details:
        "Public prefix results can remain in server memory for up to 6 hours and network website results for up to 24 hours; caches are not durable.",
      providerControlled: true,
    },
  },
  relatedTools: ["subnet-calculator", "rdns-checker", "sender-score"],
  releasedAt: "2026-11-04",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Prefixes per provider request", value: "Up to 64 prefixes per provider request" },
    { label: "Public chunk safety cap", value: "256" },
  ],
  seoMeta: {
    title: "IP Range Lookup — ASN, holder and country by subnet",
    description:
      "Split IPv4 CIDRs and ranges into subnet chunks, then resolve announcing ASN, holder, country, and network website data with CSV export.",
    primaryKeyword: "ip range lookup",
    keywords: [
      "ip range lookup",
      "cidr lookup",
      "asn lookup",
      "ip whois",
      "bgp lookup",
      "ripestat",
    ],
    canonicalPath: "/tools/ip-range-lookup",
    indexable: true,
  },
} satisfies ToolDescriptor;
