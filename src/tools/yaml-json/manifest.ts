import { FileJson } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const yamlJsonManifest = {
  slug: "yaml-json",
  path: "/tools/yaml-json",
  name: "YAML <-> JSON Converter",
  description:
    "Convert YAML to JSON and JSON to YAML on-device with explicit multi-document handling, YAML 1.2 typing notes, and a 2 MB input cap.",
  collection: "developer-data",
  icon: FileJson,
  tags: [
    "yaml to json",
    "json to yaml",
    "yaml converter",
    "json converter",
    "multi document yaml",
    "yaml 1.2",
  ],
  actions: ["convert", "format", "validate"],
  topics: ["developer", "data"],
  inputTypes: ["text", "json"],
  outputTypes: ["json", "text", "report"],
  capabilities: ["copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "YAML and JSON parsing, conversion, and formatting run in your browser. Input and output are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "YAML and JSON input and converted output are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["json-formatter", "csv-json", "spreadsheet-converter"],
  releasedAt: "2026-12-16",
  reviewedAt: "2026-12-16",
  limits: [
    {
      label: "Input size",
      value: "2 MB per conversion; larger input is rejected before parsing",
    },
    {
      label: "Multi-document YAML",
      value: "Multiple YAML documents are surfaced explicitly rather than silently merged",
    },
    {
      label: "YAML 1.2 typing",
      value: "Scalar typing follows the selected YAML 1.2 rules and may differ from YAML 1.1 parsers",
    },
  ],
  seoMeta: {
    title: "YAML to JSON and JSON to YAML Converter",
    description:
      "Convert between YAML and JSON locally with explicit multi-document handling, YAML 1.2 typing notes, precise errors, and a 2 MB cap.",
    primaryKeyword: "yaml json converter",
    keywords: [
      "yaml json converter",
      "yaml to json",
      "json to yaml",
      "yaml parser",
      "multi document yaml",
      "yaml 1.2",
    ],
    canonicalPath: "/tools/yaml-json",
    indexable: true,
  },
} satisfies ToolDescriptor;
