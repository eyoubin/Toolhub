import { FileImage } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const svgOptimizerManifest = {
  slug: "svg-optimizer",
  path: "/tools/svg-optimizer",
  name: "SVG Optimizer",
  description:
    "Minify and clean SVG markup with SVGO, compare before and after sizes, and preview the optimized SVG as an image.",
  collection: "developer-data",
  icon: FileImage,
  tags: [
    "svg optimizer",
    "svgo",
    "svg minifier",
    "svg cleaner",
    "optimize svg",
    "svg compression",
  ],
  actions: ["minify", "clean"],
  topics: ["developer", "html"],
  inputTypes: ["html", "text"],
  outputTypes: ["html", "text"],
  capabilities: ["copy", "download", "live-preview"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "SVG optimization runs locally in your browser with SVGO loaded on demand. Markup and previews are not uploaded.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "SVG markup and optimized output remain in page memory only and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["html-viewer", "json-formatter"],
  releasedAt: "2026-12-11",
  reviewedAt: "2026-12-12",
  limits: [
    {
      label: "Preset behavior",
      value:
        "SVGO preset-default may remove editor metadata and some IDs; review the optimized output before shipping.",
    },
    {
      label: "Active and external content",
      value:
        "Scripts and event handlers are removed by the preset; complex filters, fonts, and external references should be reviewed.",
    },
    {
      label: "Preview isolation",
      value:
        "Preview is rendered as an image, never as inline same-origin HTML.",
    },
    {
      label: "On-demand engine",
      value:
        "SVGO is dynamically imported inside the engine only, so the optimizer code loads when the tool runs.",
    },
  ],
  seoMeta: {
    title: "SVG Optimizer - Minify and Clean SVG",
    description:
      "Minify and clean SVG markup with SVGO, compare before and after file sizes, and preview the optimized image locally.",
    primaryKeyword: "svg optimizer",
    keywords: [
      "svg optimizer",
      "svgo",
      "svg minifier",
      "svg cleaner",
      "optimize svg online",
    ],
    canonicalPath: "/tools/svg-optimizer",
    indexable: true,
  },
} satisfies ToolDescriptor;