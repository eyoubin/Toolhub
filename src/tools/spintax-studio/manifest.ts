import { Shuffle } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const spintaxStudioManifest = {
  slug: "spintax-studio",
  path: "/tools/spintax-studio",
  name: "Spintax Studio",
  description:
    "Validate nested spintax, count exact combinations, and generate seeded reproducible versions while protecting campaign macros.",
  collection: "text-content",
  icon: Shuffle,
  tags: [
    "spintax",
    "spin text",
    "unique versions",
    "text spinner",
    "nested spintax",
    "template",
    "variations",
  ],
  actions: ["validate", "generate", "analyze"],
  topics: ["text", "content", "templates"],
  inputTypes: ["text", "template"],
  outputTypes: ["text", "report"],
  capabilities: ["copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "compact",
  processing: {
    execution: "on-device",
    summary:
      "Spintax parsing, counting, and seeded generation run in your browser. Templates are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Input templates and generated variants are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  storage: {
    scope: "browser-local",
    label: "Saved templates",
    detail:
      "Named spintax templates saved from the studio are stored in this browser's localStorage only and appear in the tool's template menu. Clearing them from the template menu or clearing site data removes them. Never transmitted to ToolHub or any provider.",
  },
  relatedTools: ["text-diff", "creative-to-template", "goodwords"],
  releasedAt: "2026-11-08",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Combination counting", value: "Exact counts are capped; astronomically large nestings report a theoretical range instead" },
  ],
  seoMeta: {
    title: "Spintax Studio — validate, count and generate variants",
    description:
      "Parse nested spintax, count exact combinations, and generate seeded unique variants while preserving email template macros on-device.",
    primaryKeyword: "spintax generator",
    keywords: [
      "spintax generator",
      "spintax checker",
      "spin text tool",
      "unique content variations",
      "nested spintax",
    ],
    canonicalPath: "/tools/spintax-studio",
    indexable: true,
  },
} satisfies ToolDescriptor;
