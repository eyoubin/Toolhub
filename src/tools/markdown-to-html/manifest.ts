import { FileCode } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const markdownToHtmlManifest = {
  slug: "markdown-to-html",
  path: "/tools/markdown-to-html",
  name: "Markdown to HTML",
  description:
    "Convert Markdown to clean HTML with a live preview for headings, lists, tables, links, images, code blocks, and blockquotes.",
  collection: "developer-data",
  icon: FileCode,
  tags: [
    "markdown to html",
    "md to html",
    "markdown converter",
    "html preview",
    "readme",
  ],
  actions: ["convert"],
  topics: ["developer", "html", "content"],
  inputTypes: ["markdown", "text"],
  outputTypes: ["html"],
  capabilities: ["copy", "download", "live-preview"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Markdown parsing and preview rendering run in your browser. Source text is not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Markdown source and generated HTML are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["html-viewer", "json-formatter", "text-diff"],
  releasedAt: "2026-11-13",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Markdown flavor", value: "CommonMark with tables and task lists; raw HTML fragments are sanitized, not trusted" },
  ],
  seoMeta: {
    title: "Markdown to HTML Converter with Live Preview",
    description:
      "Convert Markdown to escaped, clean HTML with a live preview for tables, links, images, code blocks, and blockquotes on-device.",
    primaryKeyword: "markdown to html converter",
    keywords: [
      "markdown to html converter",
      "md to html",
      "markdown preview",
      "markdown table converter",
    ],
    canonicalPath: "/tools/markdown-to-html",
    indexable: true,
  },
} satisfies ToolDescriptor;
