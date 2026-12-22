import { MailX } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const listUnsubscribeGeneratorManifest = {
  slug: "list-unsubscribe-generator",
  path: "/tools/list-unsubscribe-generator",
  name: "List-Unsubscribe Generator",
  description:
    "Produce RFC 8058-compliant List-Unsubscribe and List-Unsubscribe-Post header values in mailto and/or https URL form, with one-click handling explained.",
  collection: "email-deliverability",
  icon: MailX,
  tags: [
    "list-unsubscribe",
    "rfc 8058",
    "one-click unsubscribe",
    "unsubscribe header",
    "list unsubscribe post",
    "email headers",
  ],
  actions: ["generate", "validate"],
  topics: ["email", "deliverability"],
  inputTypes: ["domain", "text"],
  outputTypes: ["report"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "compact",
  processing: {
    execution: "on-device",
    summary:
      "Header value construction runs in your browser. URLs and addresses are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Generated header values and unsubscribe endpoints are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["email-header-reverse", "spam-trigger-checker"],
  releasedAt: "2026-11-18",
  reviewedAt: "2026-11-18",
  limits: [
    {
      label: "One-click endpoint",
      value: "Cannot verify the POST endpoint honors one-click unsubscription",
    },
    {
      label: "Transport tradeoff",
      value: "Explains mailto vs https forms; RFC 8058 one-click requires https",
    },
    {
      label: "Scope",
      value: "Header values only — no messages are sent and no endpoints are tested",
    },
  ],
  seoMeta: {
    title: "List-Unsubscribe Generator — RFC 8058 header values",
    description:
      "Generate RFC 8058-compliant List-Unsubscribe and List-Unsubscribe-Post headers in mailto and https forms, with one-click tradeoffs explained on-device.",
    primaryKeyword: "list-unsubscribe generator",
    keywords: [
      "list-unsubscribe generator",
      "rfc 8058 one-click unsubscribe",
      "list-unsubscribe-post header",
      "unsubscribe header generator",
      "email unsubscribe headers",
    ],
    canonicalPath: "/tools/list-unsubscribe-generator",
    indexable: true,
  },
} satisfies ToolDescriptor;
