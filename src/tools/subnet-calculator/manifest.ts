import { Network } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const subnetCalculatorManifest = {
  slug: "subnet-calculator",
  path: "/tools/subnet-calculator",
  name: "Subnet Calculator",
  description:
    "Calculate IPv4 network, broadcast, host range, netmask, wildcard, and usable hosts, then split the block into smaller subnets.",
  collection: "network-dns",
  icon: Network,
  tags: [
    "subnet calculator",
    "cidr",
    "netmask",
    "subnetting",
    "ipv4",
    "wildcard",
    "network",
  ],
  actions: ["calculate"],
  topics: ["network", "ip-addressing"],
  inputTypes: ["cidr", "ip-address"],
  outputTypes: ["report", "cidr"],
  capabilities: ["structured-results"],
  status: { state: "stable" },
  layout: "wide-data",
  processing: {
    execution: "on-device",
    summary:
      "Subnet calculation and splitting run in your browser. Addresses and CIDRs are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Inputs and subnet results are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  storage: {
    scope: "browser-local",
    label: "Saved network presets",
    detail:
      "Named calculation presets (input presets such as a home network block) are stored in this browser's localStorage only and appear in the tool's preset menu. Clearing them from the preset menu or clearing site data removes them. Never transmitted to ToolHub or any provider.",
  },
  relatedTools: ["ip-range-lookup", "port-checker", "dns-lookup"],
  releasedAt: "2026-11-14",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Address family", value: "IPv4 only; IPv6 addressing is covered by the IPv6 Subnet Calculator" },
  ],
  seoMeta: {
    title: "IPv4 Subnet Calculator — CIDR, netmask and split",
    description:
      "Calculate IPv4 network, broadcast, host range, netmask, wildcard, and usable hosts, then split a CIDR into smaller subnets on-device.",
    primaryKeyword: "ipv4 subnet calculator",
    keywords: [
      "ipv4 subnet calculator",
      "cidr calculator",
      "subnet mask calculator",
      "subnet splitter",
      "wildcard mask",
    ],
    canonicalPath: "/tools/subnet-calculator",
    indexable: true,
  },
} satisfies ToolDescriptor;
