import { BadgeCheck } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const caaRecordBuilderManifest = {
  slug: "caa-record-builder",
  path: "/tools/caa-record-builder",
  name: "CAA Record Builder",
  description:
    "Build a DNS CAA record set with issue, issuewild, and iodef tags, flags, and provider presets for certificate issuance policy.",
  collection: "network-dns",
  icon: BadgeCheck,
  tags: [
    "caa record",
    "certificate authority authorization",
    "issuewild",
    "iodef",
    "dns security",
    "certificate issuance",
  ],
  actions: ["generate"],
  topics: ["network", "dns", "security"],
  inputTypes: ["domain", "text"],
  outputTypes: ["dns-records", "text"],
  capabilities: ["copy"],
  status: { state: "stable" },
  layout: "compact",
  processing: {
    execution: "on-device",
    summary:
      "CAA record text is assembled locally in your browser from the selected tags, flags, and provider values. No DNS query is made.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Domain names and record values remain in page memory only and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["dns-lookup", "email-dns-analyzer"],
  releasedAt: "2026-12-10",
  reviewedAt: "2026-12-10",
  limits: [
    {
      label: "Record text only",
      value:
        "Produces CAA record text only and does not query, publish, or verify DNS records.",
    },
    {
      label: "CA identifiers",
      value:
        "Issuer values must match the certificate authority's documented identifier exactly.",
    },
    {
      label: "Issuance semantics",
      value:
        "Wildcard, iodef, and flag behavior should be verified with your CA and DNS provider before publishing.",
    },
    {
      label: "Provider presets",
      value:
        "Provider presets are starting points and may need adjustment when a CA changes its documented values.",
    },
  ],
  seoMeta: {
    title: "CAA Record Builder - Control certificate issuance",
    description:
      "Generate DNS CAA records with issue, issuewild, iodef, flags, and provider presets to control which certificate authorities can issue certificates.",
    primaryKeyword: "caa record builder",
    keywords: [
      "caa record builder",
      "caa record generator",
      "issuewild record",
      "iodef record",
      "certificate authority authorization",
    ],
    canonicalPath: "/tools/caa-record-builder",
    indexable: true,
  },
} satisfies ToolDescriptor;