import { Link2 } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const utmStripperManifest = {
  slug: "utm-stripper",
  path: "/tools/utm-stripper",
  name: "UTM & Tracking Stripper",
  description:
    "Strip utm_*, fbclid, gclid and similar tracking parameters from a pasted URL list, with a whitelist for params you need to keep.",
  collection: "text-content",
  icon: Link2,
  tags: ["utm stripper", "tracking parameter", "url cleaner", "privacy", "links"],
  actions: ["clean"],
  topics: ["text", "content", "security"],
  inputTypes: ["text"],
  outputTypes: ["text"],
  capabilities: ["copy"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "URLs are cleaned locally in your browser; tracking parameters are removed without sending your links to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "URLs are processed locally in your browser and never transmitted.",
      providerControlled: false,
    },
  },
  relatedTools: ["list-cleaner", "text-diff"],
  releasedAt: "2026-11-29",
  reviewedAt: "2026-11-29",
  limits: [
    {
      label: "Syntactic only",
      value: "Cleans the URL text; it does not fetch or verify the destination.",
    },
    {
      label: "Configurable tracking params",
      value:
        "Common trackers are preselected and custom parameter names can be added, but app-specific parameters are not auto-detected.",
    },
    {
      label: "Preserves unmatched params",
      value:
        "Parameters not on the strip list are kept in their original order; fragment and encoding are preserved.",
    },
  ],
  seoMeta: {
    title: "UTM & Tracking Parameter Stripper - Clean links in your browser",
    description:
      "Remove utm_*, fbclid, gclid and custom tracking parameters from URL lists while keeping the parameters you need. Runs entirely in your browser.",
    primaryKeyword: "utm stripper",
    keywords: [
      "utm stripper",
      "tracking parameter remover",
      "clean url",
      "remove fbclid",
      "remove gclid",
    ],
    canonicalPath: "/tools/utm-stripper",
    indexable: true,
  },
} satisfies ToolDescriptor;