import { Globe } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const ipv6SubnetCalculatorManifest = {
  slug: "ipv6-subnet-calculator",
  path: "/tools/ipv6-subnet-calculator",
  name: "IPv6 Subnet Calculator",
  description:
    "Parse, compress, and expand IPv6 addresses, compute network and host ranges with BigInt prefix math, and split a prefix into N subnets with honest count capping.",
  collection: "network-dns",
  icon: Globe,
  tags: [
    "ipv6 subnet calculator",
    "ipv6 compression",
    "ipv6 expand",
    "ipv6 prefix",
    "ipv6 subnetting",
    "bigint subnet math",
  ],
  actions: ["calculate", "convert"],
  topics: ["network", "ip-addressing"],
  inputTypes: ["ip-address", "cidr"],
  outputTypes: ["cidr", "report"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "IPv6 parsing, expansion, and subnet math run in your browser. Addresses and prefixes are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Addresses, prefixes, and subnet results are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["subnet-calculator", "ip-range-lookup"],
  releasedAt: "2026-11-18",
  reviewedAt: "2026-11-18",
  limits: [
    { label: "Address family", value: "IPv6" },
    {
      label: "Subnet listing",
      value:
        "Counts are theoretical BigInt values; the split table lists at most 256 of them with the omitted count shown, and one split may span at most 32 prefix bits",
    },
    {
      label: "Embedded IPv4",
      value:
        "Dotted-quad tails such as ::ffff:192.0.2.1 are accepted and displayed as standard IPv6, never in dotted form",
    },
    {
      label: "Scope",
      value: "No DNS or WHOIS resolution and no gateway default: IPv6 has no universal gateway convention",
    },
  ],
  seoMeta: {
    title: "IPv6 Subnet Calculator — compress, expand and split prefixes",
    description:
      "Parse and expand IPv6 addresses including :: compression, compute network, first, and last hosts with BigInt prefix math, and split prefixes into subnets on-device.",
    primaryKeyword: "ipv6 subnet calculator",
    keywords: [
      "ipv6 subnet calculator",
      "ipv6 address expander",
      "ipv6 compression",
      "ipv6 prefix split",
      "ipv6 network range",
    ],
    canonicalPath: "/tools/ipv6-subnet-calculator",
    indexable: true,
  },
} satisfies ToolDescriptor;

