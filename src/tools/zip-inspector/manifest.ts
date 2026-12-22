import { FileArchive } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const zipInspectorManifest = {
  slug: "zip-inspector",
  path: "/tools/zip-inspector",
  name: "ZIP Inspector & Extractor",
  description:
    "Inspect ZIP archive entries, sizes, compression, and dates in the browser, preview small text entries, and download selected files locally on your device.",
  collection: "files-documents",
  icon: FileArchive,
  tags: [
    "zip inspector",
    "zip extractor",
    "view zip contents",
    "extract zip file",
    "zip entry list",
    "browser zip viewer",
  ],
  actions: ["analyze", "decode", "validate"],
  topics: ["data", "developer", "security"],
  inputTypes: ["file"],
  outputTypes: ["file", "report", "text"],
  capabilities: ["copy", "download", "file-input", "progress", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "The selected ZIP archive is parsed locally in your browser; entry names and metadata stay in page memory and no archive bytes leave your device.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "The archive bytes, entry listing, previewed text, and extracted files remain in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["file-hash-verifier", "spreadsheet-converter", "html-table-extractor"],
  releasedAt: "2026-12-18",
  reviewedAt: "2026-12-18",
  limits: [
    {
      label: "Max archive size",
      value: "50 MB per ZIP file",
    },
    {
      label: "Entry display cap",
      value: "2,000 entries shown in the inspector table",
    },
    {
      label: "Text preview cap",
      value: "256 KB per previewed entry",
    },
    {
      label: "Memory use",
      value: "The whole archive is read into browser memory before entries are listed",
    },
  ],
  seoMeta: {
    title: "ZIP Inspector & Extractor - View and Extract ZIP Files",
    description:
      "Inspect ZIP entries, sizes, compressed sizes, dates, and folder flags locally, preview small text files, and download selected entries up to 50 MB.",
    primaryKeyword: "zip inspector",
    keywords: [
      "zip inspector",
      "zip extractor",
      "view zip contents",
      "extract zip online",
      "inspect zip entries",
      "browser zip viewer",
    ],
    canonicalPath: "/tools/zip-inspector",
    indexable: true,
  },
} satisfies ToolDescriptor;