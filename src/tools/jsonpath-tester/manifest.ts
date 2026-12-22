import { ListTree } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const jsonpathTesterManifest = {
  slug: "jsonpath-tester",
  path: "/tools/jsonpath-tester",
  name: "JSONPath Tester",
  description:
    "Evaluate JSONPath expressions against JSON documents in your browser, with match values, paths, and an explicit 200-match display cap.",
  collection: "developer-data",
  icon: ListTree,
  tags: [
    "jsonpath tester",
    "jsonpath online",
    "jsonpath evaluator",
    "json query",
    "jsonpath expression",
    "json path tester",
  ],
  actions: ["test", "analyze", "lookup"],
  topics: ["developer", "data"],
  inputTypes: ["json"],
  outputTypes: ["json", "report"],
  capabilities: ["copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "JSON parsing and JSONPath evaluation run in your browser. Documents and expressions are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "JSON input, JSONPath expressions, and matched results exist only in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["json-formatter", "xml-formatter", "json-schema-validator"],
  releasedAt: "2026-12-17",
  reviewedAt: "2026-12-17",
  limits: [
    {
      label: "Max input size",
      value: "2 MB JSON input",
    },
    {
      label: "Matches displayed",
      value: "200 matches per evaluation; matches beyond the cap are counted but not listed",
    },
    {
      label: "Expression support",
      value: "Dot and bracket paths, wildcards, slices, recursive descent, unions, and filter expressions through a safe expression evaluator; unsupported syntax returns an error",
    },
    {
      label: "Filter expressions",
      value: "Filters use the evaluator's safe expression subset; native JavaScript from expressions is never executed",
    },
  ],
  seoMeta: {
    title: "JSONPath Tester - Evaluate JSONPath Queries Online",
    description:
      "Test JSONPath expressions against JSON in your browser and inspect matched values and paths with a 2 MB input cap and 200-match display limit.",
    primaryKeyword: "jsonpath tester",
    keywords: [
      "jsonpath tester",
      "jsonpath online",
      "jsonpath evaluator",
      "jsonpath query tool",
      "test jsonpath expression",
    ],
    canonicalPath: "/tools/jsonpath-tester",
    indexable: true,
  },
} satisfies ToolDescriptor;