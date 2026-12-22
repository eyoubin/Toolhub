import { Library } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const regexLibraryManifest = {
  slug: "regex-library",
  path: "/tools/regex-library",
  name: "Regex Pattern Library & Explainer",
  description:
    "Browse curated safe regex patterns with test samples, and read a static plain-English explainer for a pasted regex without evaluating it.",
  collection: "text-content",
  icon: Library,
  tags: [
    "regex library",
    "regex patterns",
    "regular expression explainer",
    "safe regex",
    "regex cheat sheet",
    "redos warning",
    "pattern tokens",
  ],
  actions: ["analyze", "test"],
  topics: ["text", "developer", "content"],
  inputTypes: ["text"],
  outputTypes: ["report", "text"],
  capabilities: ["copy", "live-preview", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Curated pattern samples are matched in your browser, and pasted patterns are parsed as static tokens for explanation only. No regex or sample is sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Pasted regexes, samples, and generated explanations are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["regex-tester", "json-schema-validator", "text-inspector"],
  releasedAt: "2026-12-20",
  reviewedAt: "2026-12-20",
  limits: [
    { label: "Sample size", value: "Up to 200 KB of sample text per curated pattern test" },
    { label: "Matches", value: "At most 500 matches are listed per sample" },
    { label: "Regex length", value: "Pasted regexes up to 500 characters are explained" },
    { label: "Pasted patterns", value: "Explanations are static and never execute the pasted regex" },
  ],
  seoMeta: {
    title: "Regex Pattern Library and Explainer - Safe Patterns and Token Breakdown",
    description:
      "Explore curated safe regular expressions with test samples, then get a static token-by-token explanation of a pasted regex with flags and ReDoS warnings.",
    primaryKeyword: "regex pattern library explainer",
    keywords: [
      "regex pattern library explainer",
      "safe regex patterns",
      "regular expression explainer",
      "regex token breakdown",
      "redos warning checker",
      "curated regex samples",
    ],
    canonicalPath: "/tools/regex-library",
    indexable: true,
  },
} satisfies ToolDescriptor;
