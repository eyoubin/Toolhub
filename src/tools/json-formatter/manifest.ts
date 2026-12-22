import { Braces } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const jsonFormatterManifest = {
  slug: "json-formatter",
  path: "/tools/json-formatter",
  name: "JSON Formatter",
  description:
    "Format, minify, validate, sort, and query JSON with precise line and column error messages.",
  collection: "developer-data",
  icon: Braces,
  tags: [
    "json formatter",
    "json validator",
    "json beautifier",
    "json minify",
    "json path",
    "json lint",
  ],
  actions: ["format", "beautify", "minify", "validate"],
  topics: ["developer", "data"],
  inputTypes: ["json"],
  outputTypes: ["json", "report"],
  capabilities: ["copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "JSON parsing, formatting, sorting, validation, and path queries run in your browser. Data is not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "JSON input and output are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["csv-json", "jwt-decoder", "regex-tester"],
  releasedAt: "2026-11-14",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Input size", value: "Formats pasted JSON in a single pass; extremely deep nesting may exceed the recursion cap" },
  ],
  seoMeta: {
    title: "JSON Formatter and Validator — format, minify and query",
    description:
      "Beautify, minify, validate, sort, and query JSON with precise line and column errors entirely on-device.",
    primaryKeyword: "json formatter validator",
    keywords: [
      "json formatter validator",
      "json beautifier",
      "json minifier",
      "json path query",
      "json lint",
    ],
    canonicalPath: "/tools/json-formatter",
    indexable: true,
  },
} satisfies ToolDescriptor;
