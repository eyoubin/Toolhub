import { GitCompareArrows } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const jsonDiffManifest = {
  slug: "json-diff",
  path: "/tools/json-diff",
  name: "JSON Diff",
  description:
    "Compare two JSON documents structurally with key-order-insensitive, type-aware matching and path-addressed changes, all on-device.",
  collection: "developer-data",
  icon: GitCompareArrows,
  tags: [
    "json diff",
    "compare json",
    "json difference",
    "structural diff",
    "json comparison",
    "json delta",
  ],
  actions: ["compare", "analyze"],
  topics: ["developer", "data"],
  inputTypes: ["json"],
  outputTypes: ["json", "report"],
  capabilities: ["copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "JSON parsing and structural comparison run entirely in your browser. Neither document is sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Both JSON inputs and the computed diff stay in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["json-formatter", "text-diff", "json-schema-validator"],
  releasedAt: "2026-12-17",
  reviewedAt: "2026-12-17",
  limits: [
    {
      label: "Max input size",
      value: "2 MB per JSON input",
    },
    {
      label: "Key order",
      value: "Object key order is ignored during comparison",
    },
    {
      label: "Type awareness",
      value: "Values of different JSON types are reported as changes even when they look similar as text",
    },
    {
      label: "Array order",
      value: "Array elements are compared by position, so reordering counts as a change",
    },
  ],
  seoMeta: {
    title: "JSON Diff - Compare Two JSON Documents Structurally",
    description:
      "Compare two JSON documents with key-order-insensitive, type-aware matching and path-addressed changes. Runs entirely in your browser with a 2 MB cap per input.",
    primaryKeyword: "json diff",
    keywords: [
      "json diff",
      "compare json online",
      "json difference checker",
      "structural json comparison",
      "json diff tool",
    ],
    canonicalPath: "/tools/json-diff",
    indexable: true,
  },
} satisfies ToolDescriptor;