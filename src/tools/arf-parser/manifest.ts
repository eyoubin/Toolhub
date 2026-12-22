import { Inbox } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const arfParserManifest = {
  slug: "arf-parser",
  path: "/tools/arf-parser",
  name: "ARF Feedback Loop Parser",
  description:
    "Parse RFC 3464/5965 Abuse Reporting Format feedback-loop reports on-device and surface the offending message, URLs, and recipients.",
  collection: "email-deliverability",
  icon: Inbox,
  tags: [
    "arf parser",
    "feedback loop",
    "abuse report",
    "rfc 5965",
    "email complaint",
    "fbl report",
  ],
  actions: ["analyze", "decode"],
  topics: ["email", "deliverability", "security"],
  inputTypes: ["text", "email-header"],
  outputTypes: ["report", "text"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Feedback-loop reports are parsed locally in your browser to expose report fields, the offending message, URLs, and recipients. Report contents are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Feedback-loop reports and parsed results are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["list-cleaner", "email-header-reverse"],
  releasedAt: "2026-11-29",
  reviewedAt: "2026-11-29",
  limits: [
    {
      label: "Format coverage",
      value: "Vendor FBL formats vary; unsupported structures may not yield complete fields",
    },
    {
      label: "Inconclusive results",
      value: "Unrecognized formats are inconclusive and never treated as a pass",
    },
    {
      label: "Actions",
      value: "No messages are sent and no unsubscribe requests are made",
    },
  ],
  seoMeta: {
    title: "ARF Feedback Loop Parser",
    description:
      "Parse RFC 3464 and RFC 5965 abuse reports locally to inspect feedback-loop fields, offending message details, URLs, and recipients. Unknown formats remain inconclusive, and no unsubscribe action is sent.",
    primaryKeyword: "arf feedback loop parser",
    keywords: [
      "arf feedback loop parser",
      "arf report parser",
      "email feedback loop",
      "rfc 5965 parser",
      "abuse report format",
      "fbl complaint parser",
    ],
    canonicalPath: "/tools/arf-parser",
    indexable: true,
  },
} satisfies ToolDescriptor;