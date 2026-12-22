import { Eye } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const trackingPixelDetectorManifest = {
  slug: "tracking-pixel-detector",
  path: "/tools/tracking-pixel-detector",
  name: "Tracking Pixel Detector",
  description:
    "Detect 1x1 tracking images and known ESP trackers in pasted HTML email content. Runs entirely in your browser.",
  collection: "email-deliverability",
  icon: Eye,
  tags: [
    "tracking pixel detector",
    "email tracker",
    "1x1 image",
    "esp tracking",
    "html email",
    "email privacy",
  ],
  actions: ["scan", "analyze"],
  topics: ["email", "deliverability", "html", "security"],
  inputTypes: ["html"],
  outputTypes: ["report", "text"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Pasted HTML is parsed locally with DOMParser to find tracking pixels and vendor signatures. Content stays in your browser and is not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Pasted HTML and detection results are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["spam-trigger-checker", "html-viewer"],
  releasedAt: "2026-11-29",
  reviewedAt: "2026-11-29",
  limits: [
    {
      label: "Detection method",
      value: "Heuristic vendor-signature detection only; unknown trackers may be missed",
    },
    {
      label: "Click tracking",
      value: "Server-side click rewrites in hrefs are not visible",
    },
    {
      label: "Parsing",
      value: "Pasted HTML is parsed with DOMParser and never rendered",
    },
  ],
  seoMeta: {
    title: "Email Tracking Pixel Detector",
    description:
      "Detect 1x1 images and known email service provider trackers in pasted HTML. Review tracking signals locally without rendering the message or sending its contents anywhere.",
    primaryKeyword: "email tracking pixel detector",
    keywords: [
      "email tracking pixel detector",
      "tracking pixel checker",
      "email image tracker",
      "esp tracker detection",
      "html email privacy",
      "1x1 pixel detector",
    ],
    canonicalPath: "/tools/tracking-pixel-detector",
    indexable: true,
  },
} satisfies ToolDescriptor;