import { FileCode2 } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const xmlFormatterManifest = {
  slug: "xml-formatter",
  path: "/tools/xml-formatter",
  name: "XML Formatter & XPath Tester",
  description:
    "Format, minify, and validate XML, then evaluate XPath 1.0 expressions against the document on-device.",
  collection: "developer-data",
  icon: FileCode2,
  tags: [
    "xml formatter",
    "xpath tester",
    "xml validator",
    "xml beautifier",
    "xml minify",
    "xpath 1.0",
  ],
  actions: ["format", "beautify", "minify", "validate", "test"],
  topics: ["developer", "data"],
  inputTypes: ["text"],
  outputTypes: ["text", "report"],
  capabilities: ["copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "XML parsing, formatting, validation, and XPath evaluation run locally in your browser. Documents and expressions are not uploaded.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "XML input, XPath expressions, and results remain in page memory only and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["json-formatter", "regex-tester"],
  releasedAt: "2026-12-11",
  reviewedAt: "2026-12-12",
  limits: [
    {
      label: "Parser behavior",
      value:
        "Namespace-aware parsing depends on the browser DOM parser and may differ from server-side XML stacks.",
    },
    {
      label: "XPath support",
      value:
        "Evaluates XPath 1.0 expressions only; XQuery and XPath 2.0 or newer are not supported.",
    },
    {
      label: "External resources",
      value: "External entities and DTDs are not fetched or resolved.",
    },
    {
      label: "Large documents",
      value:
        "Very large documents may be slow because parsing and formatting run in the browser.",
    },
  ],
  seoMeta: {
    title: "XML Formatter and XPath Tester",
    description:
      "Format, minify, and validate XML and test XPath 1.0 expressions locally in your browser with no upload.",
    primaryKeyword: "xml formatter xpath tester",
    keywords: [
      "xml formatter xpath tester",
      "xml formatter",
      "xpath tester",
      "xml validator",
      "xpath 1.0 evaluator",
    ],
    canonicalPath: "/tools/xml-formatter",
    indexable: true,
  },
} satisfies ToolDescriptor;