import { FileJson2 } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const jsonSchemaMockManifest = {
  slug: "json-schema-mock",
  path: "/tools/json-schema-mock",
  name: "JSON Schema Mock Generator",
  description:
    "Generate deterministic seeded mock JSON from a JSON Schema in your browser, with repeatable output for the same seed and schema.",
  collection: "developer-data",
  icon: FileJson2,
  tags: [
    "json schema mock",
    "mock json generator",
    "json schema fake data",
    "schema mock data",
    "seeded json generator",
    "json schema fixture",
  ],
  actions: ["generate", "validate"],
  topics: ["developer", "data"],
  inputTypes: ["json"],
  outputTypes: ["json"],
  capabilities: ["copy", "download", "live-preview", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Schema parsing and seeded mock generation run entirely in your browser. Your schema and generated data are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "The JSON Schema, seed, and generated mock JSON remain in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: [
    "json-schema-validator",
    "json-to-typescript",
    "json-formatter",
  ],
  releasedAt: "2026-12-17",
  reviewedAt: "2026-12-17",
  limits: [
    {
      label: "Max schema size",
      value: "512 KB",
    },
    {
      label: "Generation behavior",
      value: "Output is deterministic for a given schema and seed; changing the seed changes generated values",
    },
    {
      label: "Remote references",
      value: "Remote $ref targets are not fetched over the network",
    },
    {
      label: "Schema coverage",
      value: "Generated values follow the schema keywords the in-browser generator supports; unsupported keywords are reported or ignored explicitly",
    },
  ],
  seoMeta: {
    title: "JSON Schema Mock Generator - Seeded Mock JSON",
    description:
      "Generate deterministic seeded mock JSON from a JSON Schema on-device. Repeatable fixtures for tests and prototypes with a 512 KB schema cap.",
    primaryKeyword: "json schema mock generator",
    keywords: [
      "json schema mock generator",
      "mock json from schema",
      "json schema fake data",
      "seeded mock json",
      "json schema test fixtures",
    ],
    canonicalPath: "/tools/json-schema-mock",
    indexable: true,
  },
} satisfies ToolDescriptor;