import { ScanText } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const textInspectorManifest = {
  slug: "text-inspector",
  path: "/tools/text-inspector",
  name: "Text Inspector",
  description:
    "Count characters, words, lines, and bytes, estimate reading and speaking time, and detect invisible or control characters with line numbers.",
  collection: "text-content",
  icon: ScanText,
  tags: [
    "text inspector",
    "character counter",
    "word count",
    "byte counter",
    "reading time",
    "speaking time",
    "invisible characters",
    "unicode stats",
  ],
  actions: ["analyze"],
  topics: ["text", "content"],
  inputTypes: ["text"],
  outputTypes: ["report"],
  capabilities: ["copy", "live-preview", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "All counts, timing estimates, whitespace statistics, and Unicode analysis run in your browser. Text is not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Inspected text and computed statistics remain in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["list-cleaner", "thread-splitter", "subject-preview"],
  releasedAt: "2026-12-20",
  reviewedAt: "2026-12-20",
  limits: [
    { label: "Input size", value: "Up to 2 MB of text per inspection" },
    { label: "Timing estimates", value: "Reading time assumes 200 words per minute and speaking time 130 words per minute; these are estimates, not measured delivery" },
    { label: "Invisible character list", value: "Lists the first 100 invisible or control findings; totals and category counts stay exact" },
    { label: "Unicode statistics", value: "Code points, UTF-8 bytes, and categories are exact; grapheme cluster counts are approximated" },
  ],
  seoMeta: {
    title: "Text Inspector - Character, Word, and Byte Counter",
    description:
      "Inspect text length by characters, words, lines, and UTF-8 bytes, estimate reading and speaking time, and find invisible or control characters with line numbers.",
    primaryKeyword: "text inspector character counter",
    keywords: [
      "text inspector character counter",
      "character and word count",
      "byte length counter",
      "reading and speaking time",
      "invisible character detector",
      "unicode codepoint stats",
    ],
    canonicalPath: "/tools/text-inspector",
    indexable: true,
  },
} satisfies ToolDescriptor;
