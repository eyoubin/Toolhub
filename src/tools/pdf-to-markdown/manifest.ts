import { FileText } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const pdfToMarkdownManifest = {
  slug: "pdf-to-markdown",
  path: "/tools/pdf-to-markdown",
  name: "PDF to Markdown",
  description:
    "Extract the text layer of a PDF and convert it to Markdown in your browser, with no upload and no OCR.",
  collection: "files-documents",
  icon: FileText,
  tags: [
    "pdf to markdown",
    "pdf converter",
    "extract pdf text",
    "pdf markdown",
    "local pdf tool",
  ],
  actions: ["convert"],
  topics: ["developer", "content", "data"],
  inputTypes: ["file"],
  outputTypes: ["markdown", "text"],
  capabilities: ["file-input", "copy", "download", "progress"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "PDF parsing and Markdown conversion run in your browser. The PDF and the generated Markdown are never uploaded to ToolHub.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "The PDF and converted Markdown stay in page memory only; ToolHub does not retain either file.",
      providerControlled: false,
    },
  },
  relatedTools: ["markdown-to-html", "spreadsheet-converter"],
  releasedAt: "2026-12-13",
  reviewedAt: "2026-12-14",
  limits: [
    {
      label: "File size",
      value: "25 MB per PDF.",
    },
    {
      label: "Page count",
      value: "Up to 500 pages per file.",
    },
    {
      label: "Text layer only",
      value:
        "Scanned or image-only pages have no text layer; OCR is not supported and those pages produce no text.",
    },
    {
      label: "Layout fidelity",
      value:
        "Markdown is reconstructed from extracted text and document structure; complex tables, columns, and figures may not match the original layout.",
    },
    {
      label: "Processing boundary",
      value:
        "Parsing runs entirely in the browser; no PDF content is sent to ToolHub or a third party.",
    },
  ],
  seoMeta: {
    title: "PDF to Markdown Converter - Extract PDF Text Locally",
    description:
      "Convert text-layer PDFs to Markdown in your browser. Files up to 25 MB and 500 pages are processed locally, with no upload, OCR, or server.",
    primaryKeyword: "pdf to markdown",
    keywords: [
      "pdf to markdown",
      "pdf markdown converter",
      "extract pdf text",
      "pdf to md",
      "local pdf converter",
    ],
    canonicalPath: "/tools/pdf-to-markdown",
    indexable: true,
  },
} satisfies ToolDescriptor;