import { KeyRound } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const emailDnsManifest = {
  slug: "email-dns-analyzer",
  path: "/tools/email-dns-analyzer",
  name: "Email DNS Analyzer",
  description:
    "Audit a sending domain's SPF, DMARC, common DKIM selectors, and MX records through server-side DNS queries.",
  collection: "email-deliverability",
  icon: KeyRound,
  tags: [
    "spf",
    "dmarc",
    "dkim",
    "mx lookup",
    "email authentication",
    "dns check",
    "sender domain",
    "deliverability",
  ],
  actions: ["analyze", "lookup", "validate"],
  topics: ["email", "deliverability", "dns", "security"],
  inputTypes: ["domain"],
  outputTypes: ["dns-records", "report"],
  capabilities: ["structured-results"],
  status: { state: "stable" },
  layout: "wide-data",
  processing: {
    execution: "server",
    summary:
      "The domain is sent to the ToolHub server, which queries its configured DNS resolver for SPF, DMARC, common DKIM selectors, and MX records.",
    dataSent: ["Domain name"],
    providers: [],
    retention: {
      app: "request-only",
      details: "The domain and DNS report are processed for the request and are not cached by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["dns-lookup", "sender-score", "rdns-checker"],
  nextSteps: [
    { slug: "spf-record-builder", label: "Remediate SPF findings" },
    { slug: "dmarc-policy-generator", label: "Roll out a DMARC policy" },
  ],
  releasedAt: "2026-11-08",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Domain names per request", value: "1" },
    { label: "SPF include depth", value: "12" },
  ],
  seoMeta: {
    title: "Email DNS Analyzer â€” SPF, DKIM, DMARC and MX",
    description:
      "Audit a sending domain's SPF include chain, DMARC policy, common DKIM selectors, and MX records with direct server-side DNS queries.",
    primaryKeyword: "email dns analyzer",
    keywords: [
      "email dns analyzer",
      "spf checker",
      "dmarc checker",
      "dkim lookup",
      "mx lookup",
      "sender domain check",
    ],
    canonicalPath: "/tools/email-dns-analyzer",
    indexable: true,
  },
} satisfies ToolDescriptor;
