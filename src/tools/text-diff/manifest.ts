import { GitCompareArrows } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const textDiffManifest = {
  slug: "text-diff",
  path: "/tools/text-diff",
  name: "Text Diff Checker",
  description:
    "Compare two texts side by side or inline at line, word, or character granularity with case and whitespace controls.",
  collection: "text-content",
  icon: GitCompareArrows,
  tags: [
    "diff",
    "compare",
    "text diff",
    "diff checker",
    "changes",
    "side by side",
    "spin versions",
    "proofreading",
  ],
  actions: ["compare", "analyze"],
  topics: ["text", "content", "developer"],
  inputTypes: ["text"],
  outputTypes: ["report"],
  capabilities: ["structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Diff calculation and highlighting run in your browser. Compared text is not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Compared text and diff results are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["spintax-studio", "latin-cyrillic-converter", "list-cleaner"],
  releasedAt: "2026-11-13",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Input size", value: "Intended for pasted documents; character-level diffing is capped for very large inputs" },
  ],
  seoMeta: {
    title: "Text Diff Checker — compare two texts",
    description:
      "Compare two texts and highlight additions, removals, and changes by line, word, or character entirely on-device.",
    primaryKeyword: "text diff checker",
    keywords: [
      "text diff checker",
      "compare text",
      "text comparison",
      "find text differences",
      "side by side diff",
    ],
    canonicalPath: "/tools/text-diff",
    indexable: true,
  },
} satisfies ToolDescriptor;
