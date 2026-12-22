import { Globe } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const dnsLookupManifest = {
  slug: "dns-lookup",
  path: "/tools/dns-lookup",
  name: "DNS Lookup",
  description:
    "Query A, AAAA, MX, NS, TXT, CNAME, SOA, and CAA records through the ToolHub server's DNS resolver.",
  collection: "network-dns",
  icon: Globe,
  tags: [
    "dns lookup",
    "dig",
    "nslookup",
    "a record",
    "mx record",
    "txt record",
    "dns records",
    "caa",
  ],
  actions: ["lookup"],
  topics: ["dns", "network", "developer"],
  inputTypes: ["domain"],
  outputTypes: ["dns-records", "report"],
  capabilities: ["structured-results"],
  status: { state: "stable" },
  layout: "compact",
  processing: {
    execution: "server",
    summary:
      "The hostname and selected record type are sent to the ToolHub server, which queries its configured DNS resolver.",
    dataSent: ["Hostname", "DNS record type"],
    providers: [],
    retention: {
      app: "request-only",
      details: "Hostnames and DNS answers are processed for the request and are not cached by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["email-dns-analyzer", "rdns-checker", "subnet-calculator"],
  releasedAt: "2026-11-14",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Hostname queries per request", value: "1" },
    { label: "Record types", value: "A, AAAA, MX, NS, TXT, CNAME, SOA, CAA" },
  ],
  seoMeta: {
    title: "DNS Lookup — A, MX, TXT, NS, CAA and more",
    description:
      "Look up A, AAAA, MX, NS, TXT, CNAME, SOA, and CAA records through direct server-side DNS resolver queries.",
    primaryKeyword: "dns lookup",
    keywords: [
      "dns lookup",
      "dig online",
      "nslookup online",
      "mx lookup",
      "txt record checker",
      "caa lookup",
    ],
    canonicalPath: "/tools/dns-lookup",
    indexable: true,
  },
} satisfies ToolDescriptor;
