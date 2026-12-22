import { Braces } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const jsonToTypescriptManifest = {
  slug: "json-to-typescript",
  path: "/tools/json-to-typescript",
  name: "JSON to TypeScript Generator",
  description:
    "Infer TypeScript interfaces or type aliases from sample JSON with optional and nullable handling, array element unions, and configurable root naming and export style.",
  collection: "developer-data",
  icon: Braces,
  tags: [
    "json to typescript",
    "typescript interface generator",
    "type inference",
    "json to ts",
    "interface from json",
    "type alias generator",
  ],
  actions: ["generate", "convert"],
  topics: ["developer", "data"],
  inputTypes: ["json"],
  outputTypes: ["text"],
  capabilities: ["copy", "download"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "JSON parsing and TypeScript type inference run locally in your browser. Sample payloads and generated types are not uploaded.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "JSON samples and generated TypeScript remain in page memory only and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["json-formatter", "csv-json"],
  releasedAt: "2026-12-11",
  reviewedAt: "2026-12-12",
  limits: [
    {
      label: "Sample inference",
      value:
        "Inference comes from the provided sample only and cannot prove a production contract; unseen fields may be missing.",
    },
    {
      label: "Mixed arrays",
      value:
        "Ambiguous mixed arrays produce union types that may need manual narrowing.",
    },
    {
      label: "Value semantics",
      value:
        "Numbers and dates are not inferred semantically; date-like strings stay strings.",
    },
  ],
  seoMeta: {
    title: "JSON to TypeScript Interface Generator",
    description:
      "Generate TypeScript interfaces or type aliases from sample JSON with optional, nullable, and array union handling entirely on-device.",
    primaryKeyword: "json to typescript generator",
    keywords: [
      "json to typescript generator",
      "json to typescript",
      "typescript interface generator",
      "json to ts",
      "typescript type inference",
    ],
    canonicalPath: "/tools/json-to-typescript",
    indexable: true,
  },
} satisfies ToolDescriptor;