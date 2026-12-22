import { ListFilter } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const listCleanerManifest = {
  slug: "list-cleaner",
  path: "/tools/list-cleaner",
  name: "List Cleaner",
  description:
    "Trim and deduplicate lines, extract emails, URLs, or domains, validate address syntax, and download clean results.",
  collection: "email-deliverability",
  icon: ListFilter,
  tags: [
    "email list",
    "dedupe",
    "deduplicate",
    "clean list",
    "extract emails",
    "list hygiene",
    "bounce",
    "validate emails",
    "csv",
  ],
  actions: ["clean", "validate"],
  topics: ["email", "deliverability", "data", "text"],
  inputTypes: ["text"],
  outputTypes: ["text", "csv", "report"],
  capabilities: ["copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Cleaning, extraction, deduplication, and syntax validation run in your browser. List contents are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "List input and cleaned output are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  storage: {
    scope: "browser-local",
    label: "Saved presets",
    detail:
      "Named cleaning presets (rules such as trim, dedupe, and extraction options) are stored in this browser's localStorage only and appear in the tool's preset menu. Clearing them from the preset menu or clearing site data removes them. Never transmitted to ToolHub or any provider.",
  },
  relatedTools: ["csv-json", "spam-trigger-checker", "text-diff"],
  releasedAt: "2026-11-13",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Input size", value: "Intended for pasted lists; very large files should use the spreadsheet converter" },
  ],
  seoMeta: {
    title: "List Cleaner — deduplicate and extract email addresses",
    description:
      "Clean lists on-device: trim and deduplicate lines, extract email addresses, URLs, or domains, validate syntax, and export TXT or CSV.",
    primaryKeyword: "email list cleaner",
    keywords: [
      "email list cleaner",
      "deduplicate emails",
      "extract email addresses",
      "validate email syntax",
      "list hygiene tool",
    ],
    canonicalPath: "/tools/list-cleaner",
    indexable: true,
  },
} satisfies ToolDescriptor;
