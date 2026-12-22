import { FileJson } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const csvJsonManifest = {
  slug: "csv-json",
  path: "/tools/csv-json",
  name: "CSV ↔ JSON Converter",
  description:
    "Convert CSV, TSV, semicolon, or pipe-delimited text to JSON and back while handling quoted fields, newlines, and ragged rows.",
  collection: "developer-data",
  icon: FileJson,
  tags: [
    "csv to json",
    "json to csv",
    "csv converter",
    "tsv",
    "delimited",
    "spreadsheet",
    "export",
  ],
  actions: ["convert", "validate"],
  topics: ["data", "developer"],
  inputTypes: ["csv", "json", "text"],
  outputTypes: ["csv", "json"],
  capabilities: ["copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "CSV and JSON parsing, validation, and serialization run in your browser. Data is not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Converted data is not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["json-formatter", "list-cleaner", "markdown-to-html"],
  releasedAt: "2026-11-13",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "CSV dialect", value: "Auto-detects comma, semicolon, and tab delimiters; quoted multi-line cells are supported" },
  ],
  seoMeta: {
    title: "CSV to JSON and JSON to CSV Converter",
    description:
      "Convert CSV, TSV, and other delimited text to JSON and back, with quoted-field, newline, duplicate-header, and ragged-row handling on-device.",
    primaryKeyword: "csv json converter",
    keywords: [
      "csv json converter",
      "csv to json",
      "json to csv",
      "tsv to json",
      "delimited text converter",
    ],
    canonicalPath: "/tools/csv-json",
    indexable: true,
  },
} satisfies ToolDescriptor;
