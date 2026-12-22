import { ShieldCheck } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const spfRecordBuilderManifest = {
  slug: "spf-record-builder",
  path: "/tools/spf-record-builder",
  name: "SPF Record Builder",
  description:
    "Draft a correct SPF TXT record from your actual sending sources — IPs, includes, a/mx mechanisms, and qualifiers — while a static DNS lookup budget tracks the 10-lookup limit.",
  collection: "email-deliverability",
  icon: ShieldCheck,
  tags: [
    "spf record builder",
    "spf generator",
    "spf txt record",
    "spf lookup limit",
    "spf flattening",
    "sender policy framework",
    "email authentication",
  ],
  actions: ["generate", "validate"],
  topics: ["email", "deliverability", "dns", "security"],
  inputTypes: ["domain", "ip-address"],
  outputTypes: ["dns-records", "report"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "SPF drafting and the DNS lookup-budget count run in your browser. Record inputs and mechanisms are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Draft records and sending-source inputs are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["email-dns-analyzer", "dmarc-policy-generator"],
  nextSteps: [
    { slug: "email-dns-analyzer", label: "Verify the record live" },
    { slug: "dmarc-policy-generator", label: "Roll out a DMARC policy" },
  ],
  releasedAt: "2026-11-18",
  reviewedAt: "2026-11-18",
  limits: [
    {
      label: "Include verification",
      value: "Static draft only — includes are not resolved or confirmed to exist",
    },
    {
      label: "Lookup budget",
      value: "Counts mechanisms in the draft text (SPF limit: 10); not a live DNS check",
    },
    {
      label: "Qualifier and copy honesty",
      value: "Shows the exact qualifier and record text with no silent defaults",
    },
  ],
  seoMeta: {
    title: "SPF Record Builder — draft TXT records with a lookup budget",
    description:
      "Draft an SPF TXT record from IPs, includes, and a/mx mechanisms, with a static 10-DNS-lookup budget computed from the draft, entirely on-device.",
    primaryKeyword: "spf record builder",
    keywords: [
      "spf record builder",
      "spf generator",
      "spf txt record",
      "spf lookup limit",
      "spf record creator",
    ],
    canonicalPath: "/tools/spf-record-builder",
    indexable: true,
  },
} satisfies ToolDescriptor;
