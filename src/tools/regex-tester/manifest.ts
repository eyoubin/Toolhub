import { SearchCode } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const regexTesterManifest = {
  slug: "regex-tester",
  path: "/tools/regex-tester",
  name: "Regex Tester",
  description:
    "Test JavaScript regular expressions live with highlighted matches, capture groups, flags, and a replacement preview.",
  collection: "developer-data",
  icon: SearchCode,
  tags: [
    "regex tester",
    "regular expression",
    "regex",
    "regex groups",
    "regex replace",
    "javascript regex",
  ],
  actions: ["test", "validate"],
  topics: ["developer", "text"],
  inputTypes: ["text"],
  outputTypes: ["text", "report"],
  capabilities: ["live-preview", "structured-results"],
  status: { state: "stable" },
  layout: "compact",
  processing: {
    execution: "on-device",
    summary:
      "Regular-expression compilation, matching, group extraction, and replacement preview run in your browser. Test text is not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Patterns, test text, and matches are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  storage: {
    scope: "browser-local",
    label: "Saved patterns",
    detail:
      "Named regex presets are stored in this browser's localStorage only and appear in the tool's preset menu. Clearing them from the preset menu or clearing site data removes them. Never transmitted to ToolHub or any provider.",
  },
  relatedTools: ["json-formatter", "text-diff", "list-cleaner"],
  releasedAt: "2026-11-14",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Regex engine", value: "JavaScript" },
  ],
  seoMeta: {
    title: "JavaScript Regex Tester — live matches, groups and replace",
    description:
      "Test JavaScript regular expressions with live match highlighting, capture and named groups, flags, and a replacement preview on-device.",
    primaryKeyword: "javascript regex tester",
    keywords: [
      "javascript regex tester",
      "regex checker",
      "regular expression tester",
      "regex capture groups",
      "regex replace preview",
    ],
    canonicalPath: "/tools/regex-tester",
    indexable: true,
  },
} satisfies ToolDescriptor;
