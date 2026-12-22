import { Files } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const pdfPageToolkitManifest = {
  slug: "pdf-page-toolkit",
  path: "/tools/pdf-page-toolkit",
  name: "PDF Page Toolkit",
  description:
    "Preview pages, merge up to 20 PDFs, reorder, rotate, or delete pages in your browser, then download the rebuilt PDF without uploading it.",
  collection: "files-documents",
  icon: Files,
  tags: [
    "pdf page toolkit",
    "merge pdf",
    "pdf page preview",
    "reorder pdf pages",
    "rotate pdf pages",
  ],
  actions: ["convert", "format"],
  topics: ["developer", "data"],
  inputTypes: ["file"],
  outputTypes: ["file"],
  capabilities: ["file-input", "download", "progress", "batch", "live-preview"],
  status: { state: "stable" },
  layout: "compact",
  processing: {
    execution: "on-device",
    summary:
      "PDFs are read, previewed, rearranged, and rewritten in your browser. The source files, rendered page previews, and the exported PDF never leave the device.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Opened PDFs, rendered previews, and the rebuilt document stay in page memory only; ToolHub does not retain any source or output file.",
      providerControlled: false,
    },
  },
  relatedTools: ["spreadsheet-converter", "pdf-to-markdown"],
  releasedAt: "2026-12-13",
  reviewedAt: "2026-12-14",
  limits: [
    {
      label: "File size",
      value: "25 MB per PDF.",
    },
    {
      label: "Merge input",
      value: "Up to 20 files per merge.",
    },
    {
      label: "Page count",
      value: "500 total pages across the working set.",
    },
    {
      label: "Operation scope",
      value:
        "Preview, merge, reorder, rotate, and delete whole pages; text, forms, annotations, and images inside a page are not edited.",
    },
    {
      label: "Processing boundary",
      value:
        "Page previews and page operations run entirely in the browser; no PDF is sent to ToolHub or a third party.",
    },
  ],
  seoMeta: {
    title: "PDF Page Toolkit - Preview, Merge, and Reorder PDFs",
    description:
      "Preview pages, merge up to 20 PDFs, reorder, rotate, or delete pages, and download the result. 25 MB per file and 500 total pages, processed locally.",
    primaryKeyword: "pdf page toolkit",
    keywords: [
      "pdf page toolkit",
      "merge pdf",
      "pdf page preview",
      "reorder pdf pages",
      "rotate pdf pages",
    ],
    canonicalPath: "/tools/pdf-page-toolkit",
    indexable: true,
  },
} satisfies ToolDescriptor;