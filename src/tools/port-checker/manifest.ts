import { Plug } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const portCheckerManifest = {
  slug: "port-checker",
  path: "/tools/port-checker",
  name: "Port Checker",
  description:
    "Run bounded TCP connect checks across public IPv4 addresses, CIDRs, or ranges with service names, progress, and CSV export.",
  collection: "network-dns",
  icon: Plug,
  tags: [
    "port scanner",
    "open ports",
    "tcp",
    "port check",
    "firewall test",
    "network",
  ],
  actions: ["scan"],
  topics: ["network", "security", "ip-addressing"],
  inputTypes: ["ip-address", "ip-range", "cidr", "port"],
  outputTypes: ["report", "csv"],
  capabilities: ["batch", "cancel", "download", "progress", "structured-results"],
  status: { state: "stable" },
  layout: "wide-data",
  processing: {
    execution: "server",
    summary:
      "Public IPv4 targets, ports, and timeout settings are sent to the ToolHub server, which opens bounded TCP connections. Private and internal targets are refused.",
    dataSent: ["Public IPv4 targets", "TCP port numbers", "Timeout setting"],
    providers: [],
    retention: {
      app: "request-only",
      details: "Targets and scan results are processed for the request and are not cached by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["ip-range-lookup", "subnet-calculator", "dns-lookup"],
  releasedAt: "2026-11-06",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Address-port combinations", value: "5,000 per request" },
    { label: "Timeout", value: "500–15,000 ms" },
    { label: "Targets", value: "Public IPv4 only" },
  ],
  seoMeta: {
    title: "Port Checker — bounded TCP connect scanner",
    description:
      "Check TCP ports on public IPv4 addresses and CIDR ranges with service names, retry handling, progress, and CSV export.",
    primaryKeyword: "tcp port checker",
    keywords: [
      "tcp port checker",
      "open port scanner",
      "port scan",
      "closed port test",
      "firewall test",
    ],
    canonicalPath: "/tools/port-checker",
    indexable: true,
  },
} satisfies ToolDescriptor;
