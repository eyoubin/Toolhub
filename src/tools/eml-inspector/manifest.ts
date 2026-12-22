import { FileSearch } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const emlInspectorManifest = {
  slug: "eml-inspector",
  path: "/tools/eml-inspector",
  name: ".eml Inspector",
  description:
    "Open a pasted or uploaded .eml file on-device: parsed headers, routing hops, authentication results, and a sandboxed text body overview.",
  collection: "email-deliverability",
  icon: FileSearch,
  tags: [
    "eml inspector",
    "eml file viewer",
    "email headers",
    "routing hops",
    "email authentication",
    "mime parser",
  ],
  actions: ["analyze", "decode"],
  topics: ["email", "deliverability", "security"],
  inputTypes: ["file", "text", "email-header"],
  outputTypes: ["report", "text"],
  capabilities: ["file-input", "copy", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Uploaded or pasted EML content is parsed locally in your browser to show headers, routing hops, authentication results, and a sandboxed text overview. Message data is not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Uploaded or pasted EML content and parsed results are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["email-header-reverse", "tracking-pixel-detector"],
  releasedAt: "2026-11-29",
  reviewedAt: "2026-11-29",
  limits: [
    {
      label: "Body handling",
      value: "Body content is text-parsed only and never executed or rendered as live HTML",
    },
    {
      label: "Attachments",
      value: "Attachments are listed but not extracted or opened",
    },
    {
      label: "Encoding",
      value: "Malformed MIME and unsupported encoding edge cases produce honest errors",
    },
  ],
  seoMeta: {
    title: ".eml File Inspector",
    description:
      "Inspect uploaded or pasted .eml files locally, including parsed headers, routing hops, authentication results, and a safe text-only body overview. Attachments are listed without extraction, and message HTML is never rendered live.",
    primaryKeyword: "eml file viewer online",
    keywords: [
      "eml file viewer online",
      "eml inspector",
      "email header parser",
      "eml routing hops",
      "email authentication results",
      "mime email viewer",
    ],
    canonicalPath: "/tools/eml-inspector",
    indexable: true,
  },
} satisfies ToolDescriptor;