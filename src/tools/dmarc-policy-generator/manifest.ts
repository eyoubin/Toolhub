import { MailCheck } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const dmarcPolicyGeneratorManifest = {
  slug: "dmarc-policy-generator",
  path: "/tools/dmarc-policy-generator",
  name: "DMARC Policy Generator",
  description:
    "Build a phased DMARC record — p=none to quarantine to reject — with rua, pct, sp, alignment modes, and fo, plus a visible rollout checklist.",
  collection: "email-deliverability",
  icon: MailCheck,
  tags: [
    "dmarc policy generator",
    "dmarc record",
    "dmarc p=none",
    "dmarc rollout",
    "rua",
    "dmarc pct",
    "email authentication",
  ],
  actions: ["generate", "validate"],
  topics: ["email", "deliverability", "dns", "security"],
  inputTypes: ["domain"],
  outputTypes: ["dns-records", "report"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "compact",
  processing: {
    execution: "on-device",
    summary:
      "DMARC record construction and validation run in your browser. Domains and report URIs are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Draft policies and rua URIs are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["email-dns-analyzer", "spf-record-builder"],
  nextSteps: [
    { slug: "email-dns-analyzer", label: "Verify the published policy" },
  ],
  releasedAt: "2026-11-18",
  reviewedAt: "2026-11-18",
  limits: [
    {
      label: "Aggregate reports",
      value: "Suggests rua URIs only — no reports are received, read, or parsed here",
    },
    {
      label: "Report collection",
      value: "ToolHub does not collect or host DMARC aggregate reports",
    },
    {
      label: "Publishing",
      value: "Generates the record text; DNS changes are not written",
    },
  ],
  seoMeta: {
    title: "DMARC Policy Generator — phased rollout records",
    description:
      "Build a phased DMARC record from p=none to reject with rua, pct, sp, adkim/aspf, and fo, plus a visible rollout checklist, entirely on-device.",
    primaryKeyword: "dmarc policy generator",
    keywords: [
      "dmarc policy generator",
      "dmarc record generator",
      "dmarc p=none to reject",
      "dmarc rua",
      "dmarc rollout",
    ],
    canonicalPath: "/tools/dmarc-policy-generator",
    indexable: true,
  },
} satisfies ToolDescriptor;
