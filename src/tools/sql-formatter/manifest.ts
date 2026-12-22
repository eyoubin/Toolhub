import { Database } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const sqlFormatterManifest = {
  slug: "sql-formatter",
  path: "/tools/sql-formatter",
  name: "SQL Formatter",
  description:
    "Format SQL queries with dialect-aware parsing, configurable keyword casing, and indentation options entirely on your device.",
  collection: "developer-data",
  icon: Database,
  tags: [
    "sql formatter",
    "sql beautifier",
    "format sql query",
    "sql dialect",
    "keyword case",
    "sql indent",
    "postgres mysql sqlite formatter",
  ],
  actions: ["format", "beautify"],
  topics: ["developer", "data"],
  inputTypes: ["text"],
  outputTypes: ["text"],
  capabilities: ["copy", "download", "live-preview"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "SQL parsing and formatting run in your browser through a dynamically imported formatter library. Queries are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "SQL input and formatted output remain in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["csv-json", "json-formatter", "spreadsheet-converter"],
  releasedAt: "2026-12-20",
  reviewedAt: "2026-12-20",
  limits: [
    { label: "Input size", value: "Up to 256 KB of SQL per format operation" },
    { label: "Dialects", value: "Limited to dialects supported by the bundled sql-formatter library" },
    { label: "Invalid SQL", value: "Queries with syntax errors are rejected with a parse error rather than reformatted" },
  ],
  seoMeta: {
    title: "SQL Formatter - Format SQL with Dialect and Keyword Case Options",
    description:
      "Beautify SQL queries on-device with dialect selection, uppercase or lowercase keyword options, customizable indentation, and copy or download output.",
    primaryKeyword: "sql formatter",
    keywords: [
      "sql formatter",
      "sql beautifier",
      "format sql query online",
      "sql keyword case",
      "sql indentation formatter",
      "dialect aware sql formatter",
    ],
    canonicalPath: "/tools/sql-formatter",
    indexable: true,
  },
} satisfies ToolDescriptor;
