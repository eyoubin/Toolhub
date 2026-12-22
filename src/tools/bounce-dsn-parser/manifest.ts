import { MailWarning } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const bounceDsnParserManifest = {
  slug: "bounce-dsn-parser",
  path: "/tools/bounce-dsn-parser",
  name: "Bounce / DSN Parser",
  description:
    "Parse an NDR or delivery status notification on-device for RFC 3464 status codes, per-recipient actions, failing stages, and suggested fixes.",
  collection: "email-deliverability",
  icon: MailWarning,
  tags: [
    "bounce parser",
    "dsn parser",
    "ndr parser",
    "delivery status notification",
    "rfc 3464",
    "email bounce",
  ],
  actions: ["analyze", "decode"],
  topics: ["email", "deliverability", "developer"],
  inputTypes: ["text", "email-header"],
  outputTypes: ["report", "text"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Delivery status notifications and bounce messages are parsed locally in your browser. Message contents are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Pasted bounce messages and parsed results are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["list-cleaner", "eml-inspector", "arf-parser"],
  releasedAt: "2026-12-16",
  reviewedAt: "2026-12-16",
  limits: [
    {
      label: "Input size",
      value: "512 KB per message; larger input is rejected before parsing",
    },
    {
      label: "DSN structure",
      value: "Input without recognizable DSN structure is reported as inconclusive, never as a clean result",
    },
    {
      label: "Suggested fixes",
      value: "Fixes are guidance from the reported status and remote response, not a guarantee of delivery",
    },
  ],
  seoMeta: {
    title: "Bounce and DSN Parser with RFC 3464 Status Codes",
    description:
      "Paste an NDR or delivery status notification and parse RFC 3464 status codes, per-recipient actions, failing stages, and suggested fixes locally. Missing DSN structure stays inconclusive.",
    primaryKeyword: "bounce dsn parser",
    keywords: [
      "bounce dsn parser",
      "dsn parser",
      "ndr parser",
      "rfc 3464 status codes",
      "email bounce parser",
      "delivery status notification",
    ],
    canonicalPath: "/tools/bounce-dsn-parser",
    indexable: true,
  },
} satisfies ToolDescriptor;
