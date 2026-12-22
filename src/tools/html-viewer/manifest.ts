import { Code2 } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const htmlViewerManifest = {
  slug: "html-viewer",
  path: "/tools/html-viewer",
  name: "HTML Viewer & Beautifier",
  description:
    "Preview HTML in a sandbox, beautify source with consistent indentation, minify it, and inspect email-oriented markup on-device.",
  collection: "developer-data",
  icon: Code2,
  tags: [
    "html",
    "viewer",
    "beautify",
    "format",
    "minify",
    "preview",
    "editor",
  ],
  actions: ["beautify", "format", "minify", "analyze"],
  topics: ["developer", "html", "email"],
  inputTypes: ["html", "file"],
  outputTypes: ["html", "report"],
  capabilities: ["copy", "download", "file-input", "live-preview"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Formatting, analysis, and the sandboxed preview run in your browser. HTML source is not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "HTML input and output are not retained. Interface preferences may remain in this browser's local storage.",
      providerControlled: false,
    },
  },
  relatedTools: ["markdown-to-html", "html-translate", "creative-to-template"],
  releasedAt: "2026-11-05",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Preview sandbox", value: "Scripts, forms, frames, remote assets, and outbound connections are blocked in the preview" },
  ],
  seoMeta: {
    title: "HTML Viewer, Beautifier and Minifier",
    description:
      "Preview HTML in a sandbox, beautify messy markup, and minify source entirely on-device without uploading it.",
    primaryKeyword: "html viewer beautifier",
    keywords: [
      "html viewer beautifier",
      "html formatter",
      "html minifier",
      "html preview",
      "email html viewer",
    ],
    canonicalPath: "/tools/html-viewer",
    indexable: true,
  },
} satisfies ToolDescriptor;
