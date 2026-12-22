import { Feather } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const goodwordsManifest = {
  slug: "goodwords",
  path: "/tools/goodwords",
  name: "GoodWords — Positive Text Studio",
  description:
    "Generate warm multilingual text with verified character, word, sentence, or line counts across 28 languages.",
  collection: "text-content",
  icon: Feather,
  tags: [
    "positive text",
    "generator",
    "multilingual",
    "word count",
    "character count",
    "gemini",
    "ai writing",
    "goodwords",
  ],
  actions: ["generate"],
  topics: ["content", "text", "localization"],
  inputTypes: ["text"],
  outputTypes: ["text"],
  capabilities: ["copy", "download", "structured-results"],
  status: {
    state: "limited",
    note: "Generation is available only when the deployment has a supported Gemini API key configured.",
  },
  layout: "split",
  processing: {
    execution: "external-provider",
    summary:
      "Language, format, count constraint, topic, and an optional prior variation are sent through the ToolHub server to Google Gemini for generation.",
    dataSent: [
      "Language and format choices",
      "Requested count constraint",
      "Topic prompt",
      "Optional previous text for variation",
    ],
    providers: [{ name: "Google Gemini", role: "Generates requested text" }],
    retention: {
      app: "request-only",
      details:
        "ToolHub does not cache prompts or generated text; the external provider controls its own request handling.",
      providerControlled: true,
    },
  },
  relatedTools: ["spintax-studio", "text-diff", "creative-to-template"],
  releasedAt: "2026-11-05",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Languages", value: "28" },
    { label: "Requested count", value: "1–100,000" },
    { label: "Verification attempts", value: "3" },
  ],
  seoMeta: {
    title: "GoodWords — Multilingual Positive Text Studio",
    description:
      "Generate uplifting multilingual text with verified character, word, sentence, or line counts across 28 languages.",
    primaryKeyword: "positive text generator",
    keywords: [
      "positive text generator",
      "multilingual writing generator",
      "exact word count text",
      "character limit writer",
      "goodwords",
    ],
    canonicalPath: "/tools/goodwords",
    indexable: false,
  },
} satisfies ToolDescriptor;
