import { MailOpen } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const subjectPreviewManifest = {
  slug: "subject-preview",
  path: "/tools/subject-preview",
  name: "Inbox Subject Preview",
  description:
    "Estimate how an email subject line and preheader truncate in Gmail, Outlook, and Apple Mail on desktop and mobile using width-based heuristics.",
  collection: "email-deliverability",
  icon: MailOpen,
  tags: [
    "subject line preview",
    "email subject tester",
    "preheader preview",
    "inbox truncation",
    "subject line length",
    "email preview tool",
  ],
  actions: ["analyze", "compare"],
  topics: ["content", "deliverability", "email"],
  inputTypes: ["text"],
  outputTypes: ["report", "text"],
  capabilities: ["copy", "live-preview", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "The subject line and preheader are measured in your browser with width-based heuristics; no email content leaves your device or is stored.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "The subject text, preheader text, and computed approximations remain in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["spam-trigger-checker", "goodwords", "email-header-reverse"],
  releasedAt: "2026-12-18",
  reviewedAt: "2026-12-18",
  limits: [
    {
      label: "Method",
      value: "Width-based approximation, not client screenshots or live rendering",
    },
    {
      label: "Profiles",
      value: "Gmail, Outlook, and Apple Mail on desktop and mobile presets only",
    },
    {
      label: "Inputs",
      value: "Subject line and preheader text only; sender name and badges are not modeled",
    },
    {
      label: "Accuracy",
      value: "Client fonts and user text-size settings can shift real truncation points",
    },
  ],
  seoMeta: {
    title: "Inbox Subject Preview - Email Subject and Preheader Truncation",
    description:
      "Approximate subject line and preheader truncation for Gmail, Outlook, and Apple Mail on desktop and mobile with labeled width-based heuristics.",
    primaryKeyword: "inbox subject preview",
    keywords: [
      "inbox subject preview",
      "subject line preview",
      "email subject tester",
      "preheader preview",
      "email subject truncation",
      "subject line length checker",
    ],
    canonicalPath: "/tools/subject-preview",
    indexable: true,
  },
} satisfies ToolDescriptor;