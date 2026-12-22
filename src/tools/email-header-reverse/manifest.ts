import { Mail } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const emailHeaderReverseManifest = {
  slug: "email-header-reverse",
  path: "/tools/email-header-reverse",
  name: "Email Header Reverse Converter",
  description:
    "Turn a real email header block into a campaign pattern template with date, recipient, and variable-atom macros.",
  collection: "email-deliverability",
  icon: Mail,
  tags: [
    "email",
    "header",
    "reverse",
    "template",
    "smtp",
    "message-id",
    "pattern",
    "macros",
  ],
  actions: ["convert", "generate"],
  topics: ["email", "templates", "developer"],
  inputTypes: ["email-header", "text", "file"],
  outputTypes: ["template", "text"],
  capabilities: ["copy", "file-input"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Header parsing and template generation run in your browser. Header values are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Header input and generated templates are not retained. Interface preferences may remain in this browser's local storage.",
      providerControlled: false,
    },
  },
  relatedTools: ["creative-to-template", "spintax-studio", "email-dns-analyzer"],
  releasedAt: "2026-11-04",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Hop analysis", value: "Reads Received hops top-down; forged or malformed hops are flagged, never silently reordered" },
  ],
  seoMeta: {
    title: "Email Header Reverse Converter",
    description:
      "Reverse real email headers into reusable pattern templates with SMTP date, recipient, and variable-atom macros entirely on-device.",
    primaryKeyword: "email header template converter",
    keywords: [
      "email header template converter",
      "reverse email header",
      "header template",
      "smtp date tag",
      "campaign macros",
    ],
    canonicalPath: "/tools/email-header-reverse",
    indexable: true,
  },
} satisfies ToolDescriptor;
