import { ScanSearch } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const socialLinkInspectorManifest = {
  slug: "social-link-inspector",
  path: "/tools/social-link-inspector",
  name: "Social Post Link Inspector",
  description:
    "Inspect and canonicalize X/Twitter, YouTube, Instagram, Facebook, and TikTok post links on-device without opening them.",
  collection: "media-links",
  icon: ScanSearch,
  tags: [
    "social link inspector",
    "canonical url",
    "twitter link parser",
    "youtube url parser",
    "instagram link",
    "tiktok link",
    "facebook post url",
    "link cleanup",
  ],
  actions: ["analyze", "clean", "validate"],
  topics: ["content", "data", "text"],
  inputTypes: ["text"],
  outputTypes: ["report", "text"],
  capabilities: ["copy", "live-preview", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "The pasted URL is parsed and canonicalized as a string in your browser. No request is made to the link or its platform.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "The inspected URL and parsed fields stay in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["link-vault", "social-link-extractor", "embed-code-builder"],
  releasedAt: "2026-12-18",
  reviewedAt: "2026-12-18",
  limits: [
    {
      label: "Input length",
      value: "URL input is limited to 2,048 characters",
    },
    {
      label: "Platforms",
      value:
        "Recognizes X/Twitter, YouTube, Instagram, Facebook, and TikTok post or video URL shapes only",
    },
    {
      label: "Network behavior",
      value:
        "Syntax and path analysis only; the tool never requests the URL and cannot expand short links",
    },
  ],
  seoMeta: {
    title: "Social Post Link Inspector - Canonical Social URL Parser",
    description:
      "Parse X/Twitter, YouTube, Instagram, Facebook, and TikTok post links on-device to see the platform, kind, ID, canonical URL, and warnings without any network request.",
    primaryKeyword: "social link inspector",
    keywords: [
      "social link inspector",
      "social url parser",
      "canonical url checker",
      "twitter link parser",
      "youtube url parser",
      "social post link canonicalizer",
    ],
    canonicalPath: "/tools/social-link-inspector",
    indexable: true,
  },
} satisfies ToolDescriptor;