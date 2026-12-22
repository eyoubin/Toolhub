import { Table } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const htmlTableExtractorManifest = {
  slug: "html-table-extractor",
  path: "/tools/html-table-extractor",
  name: "HTML Table Extractor",
  description:
    "Paste or open an HTML document, pick a table, and extract it as CSV, Markdown, or JSON on-device with browser-native HTML parsing.",
  collection: "files-documents",
  icon: Table,
  tags: [
    "html table",
    "table extractor",
    "html to csv",
    "html to markdown",
    "html to json",
    "table converter",
  ],
  actions: ["convert", "analyze"],
  topics: ["developer", "data", "html"],
  inputTypes: ["html", "file"],
  outputTypes: ["csv", "json", "markdown"],
  capabilities: ["file-input", "copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "HTML parsing and table extraction run in your browser with browser-native parsing only. Pasted or opened HTML is never rendered, executed, or sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "HTML input, table data, and exported output remain in page memory only and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["csv-json", "spreadsheet-converter", "html-viewer"],
  releasedAt: "2026-12-16",
  reviewedAt: "2026-12-16",
  limits: [
    {
      label: "HTML input size",
      value: "Up to 2 MB of pasted HTML; larger input is rejected.",
    },
    {
      label: "Table size",
      value:
        "Up to 2,000 rows and 100 columns per table; rows or columns past the cap are truncated with an explicit warning.",
    },
    {
      label: "Parsing safety",
      value:
        "Parsed as an inert browser document only; HTML is never rendered, scripts never run, and no remote assets are loaded.",
    },
    {
      label: "Table semantics",
      value:
        "Extracts structural table markup only; spans and nested table layouts may not map cleanly to a rectangular grid.",
    },
  ],
  seoMeta: {
    title: "HTML Table Extractor - Table to CSV, Markdown, JSON",
    description:
      "Extract any HTML table to CSV, Markdown, or JSON in your browser. In-browser HTML parsing with a 2 MB input cap and explicit 2,000-row and 100-column truncation limits.",
    primaryKeyword: "html table extractor",
    keywords: [
      "html table extractor",
      "html table to csv",
      "html table to markdown",
      "html table to json",
      "extract table from html",
    ],
    canonicalPath: "/tools/html-table-extractor",
    indexable: true,
  },
} satisfies ToolDescriptor;