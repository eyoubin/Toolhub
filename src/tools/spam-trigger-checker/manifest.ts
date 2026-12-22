import { Siren } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const spamTriggerManifest = {
  slug: "spam-trigger-checker",
  path: "/tools/spam-trigger-checker",
  name: "Spam-Trigger Checker",
  description:
    "Score and clean email HTML or plain text with multilingual trigger dictionaries, highlighted risks, and markup-preserving rewrites.",
  collection: "email-deliverability",
  icon: Siren,
  tags: [
    "spam check",
    "spam words",
    "spam score",
    "email deliverability",
    "spam trigger",
    "creative check",
    "filter words",
  ],
  actions: ["analyze", "clean"],
  topics: ["email", "deliverability", "content", "html"],
  inputTypes: ["text", "html"],
  outputTypes: ["text", "html", "report"],
  capabilities: ["copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "wide-data",
  processing: {
    execution: "on-device",
    summary:
      "Dictionary scoring and rewrites run in your browser. Email copy and HTML are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Email input, findings, and rewrites are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["creative-to-template", "html-viewer", "list-cleaner"],
  releasedAt: "2026-11-15",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Languages", value: "English, French, Dutch, Danish, Swedish" },
  ],
  seoMeta: {
    title: "Spam-Trigger Checker for Email Copy and HTML",
    description:
      "Analyze and clean email copy or HTML with multilingual trigger dictionaries, highlighted risks, and markup-preserving rewrites on-device.",
    primaryKeyword: "email spam trigger checker",
    keywords: [
      "email spam trigger checker",
      "spam words test",
      "email spam score",
      "clean email html",
      "multilingual spam checker",
      "deliverability copy check",
    ],
    canonicalPath: "/tools/spam-trigger-checker",
    indexable: true,
  },
} satisfies ToolDescriptor;
