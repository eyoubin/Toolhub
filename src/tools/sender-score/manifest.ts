import { Gauge } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const senderScoreManifest = {
  slug: "sender-score",
  path: "/tools/sender-score",
  name: "Sender Score & Blacklist Report",
  description:
    "Check one IPv4 address against DNS blocklists and inspect reverse DNS, ASN, holder, country, and available Sender Score context.",
  collection: "email-deliverability",
  icon: Gauge,
  tags: [
    "sender score",
    "blacklist",
    "blocklist",
    "email reputation",
    "spamhaus",
    "barracuda",
    "spamcop",
    "deliverability",
  ],
  actions: ["analyze", "lookup"],
  topics: ["deliverability", "email", "security", "ip-addressing"],
  inputTypes: ["ip-address"],
  outputTypes: ["report"],
  capabilities: ["structured-results"],
  status: {
    state: "beta",
    note: "Blocklist access can be inconclusive, and the official Sender Score value may be unavailable in the deployment environment.",
  },
  layout: "wide-data",
  processing: {
    execution: "external-provider",
    summary:
      "The IPv4 address is sent through the ToolHub server to DNS blocklist zones, RIPEstat, the server's DNS resolver, and the official Sender Score page when available.",
    dataSent: ["IPv4 address"],
    providers: [
      { name: "DNS blocklist operators", role: "Listing-status queries" },
      { name: "RIPEstat", role: "ASN, holder, and country context" },
      { name: "Sender Score", role: "Official score when the report is reachable" },
    ],
    retention: {
      app: "memory-cache",
      details:
        "Fetched Sender Score results can remain in server memory for up to 24 hours; unavailable results are cached for up to 5 minutes.",
      providerControlled: true,
    },
  },
  relatedTools: ["email-dns-analyzer", "rdns-checker", "ip-range-lookup"],
  releasedAt: "2026-11-05",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Addresses per report", value: "1 IPv4 address" },
    { label: "DNS blocklists", value: "7" },
  ],
  seoMeta: {
    title: "Sender Score and IP Blocklist Report",
    description:
      "Inspect an IPv4 address across seven DNS blocklists with reverse DNS, ASN, holder, country, and available official Sender Score context.",
    primaryKeyword: "sender score blacklist report",
    keywords: [
      "sender score blacklist report",
      "blacklist check",
      "blocklist lookup",
      "email reputation",
      "spamhaus check",
      "ip reputation",
    ],
    canonicalPath: "/tools/sender-score",
    indexable: false,
  },
} satisfies ToolDescriptor;
