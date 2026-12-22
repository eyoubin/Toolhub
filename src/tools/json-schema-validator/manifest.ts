import { FileCheck2 } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const jsonSchemaValidatorManifest = {
  slug: "json-schema-validator",
  path: "/tools/json-schema-validator",
  name: "JSON Schema Validator",
  description:
    "Validate a JSON payload against a JSON Schema and inspect clear instance paths, messages, and failing keywords for each error.",
  collection: "developer-data",
  icon: FileCheck2,
  tags: [
    "json schema",
    "payload validation",
    "ajv",
    "draft-07",
    "draft 2020-12",
    "instance path",
  ],
  actions: ["validate"],
  topics: ["developer", "data"],
  inputTypes: ["json"],
  outputTypes: ["report", "text"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "JSON parsing and schema validation run locally in your browser with Ajv. Neither the payload nor the schema is uploaded.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Payloads and schemas are processed in memory only and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["json-formatter", "jwt-decoder"],
  releasedAt: "2026-12-10",
  reviewedAt: "2026-12-10",
  limits: [
    {
      label: "Supported drafts",
      value:
        "Ajv supports JSON Schema draft-07 and draft 2020-12 keywords; other drafts may require conversion.",
    },
    {
      label: "Formats and annotations",
      value:
        "Optional format assertions and annotation behavior depend on Ajv configuration and may vary from other validators.",
    },
    {
      label: "Local validation",
      value:
        "Nothing is uploaded; external schema references may need to be bundled into the provided schema.",
    },
    {
      label: "No schema inference",
      value:
        "A schema must be provided; the tool does not infer a schema from sample JSON.",
    },
  ],
  seoMeta: {
    title: "JSON Schema Validator - Validate payloads with paths",
    description:
      "Validate JSON payloads against draft-07 or draft 2020-12 schemas with Ajv and inspect precise instance paths and error messages locally.",
    primaryKeyword: "json schema validator",
    keywords: [
      "json schema validator",
      "ajv validator",
      "validate json payload",
      "json schema draft-07",
      "json schema 2020-12",
    ],
    canonicalPath: "/tools/json-schema-validator",
    indexable: true,
  },
} satisfies ToolDescriptor;