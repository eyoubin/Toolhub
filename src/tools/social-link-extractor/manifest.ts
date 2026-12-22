import { ListTree } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const socialLinkExtractorManifest = {
  slug: "social-link-extractor",
  path: "/tools/social-link-extractor",
  name: "Social Link Extractor",
  description:
    "Extract supported social links, or optionally all links, from pasted text or HTML, then deduplicate, canonicalize, and export CSV or JSON on-device.",
  collection: "media-links",
  icon: ListTree,
  tags: [
    "social link extractor",
    "extract links from text",
    "extract urls from html",
    "link dedupe",
    "link list",
    "html link parser",
    "csv export",
  ],
  actions: ["analyze", "clean", "convert"],
  topics: ["content", "data", "html", "text"],
  inputTypes: ["text", "html"],
  outputTypes: ["json", "csv", "text"],
  capabilities: ["copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Pasted text is scanned and pasted HTML is parsed with DOMParser as inert markup in your browser. Markup is never rendered or executed, and no URL is fetched.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Pasted input and extracted link rows stay in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: [
    "social-link-inspector",
    "link-vault",
    "embed-code-builder",
  ],
  releasedAt: "2026-12-18",
  reviewedAt: "2026-12-18",
  limits: [
    {
      label: "Input size",
      value: "Pasted text or HTML is capped at 2 MB",
    },
    {
      label: "Link cap",
      value: "Extraction stops at 1,000 unique links",
    },
    {
      label: "HTML handling",
      value:
        "DOMParser only; markup is never rendered or executed and links created by client-side scripts are not seen",
    },
    {
      label: "Network behavior",
      value:
        "No destination is fetched or previewed, and shortened links are deduplicated literally",
    },
  ],
  seoMeta: {
    title: "Social Link Extractor - Pull Links from Text and HTML",
    description:
      "Extract X/Twitter, YouTube, Instagram, Facebook, and TikTok links, or all links, from pasted text or HTML with DOMParser only, deduplicated and exportable as CSV or JSON.",
    primaryKeyword: "social link extractor",
    keywords: [
      "social link extractor",
      "extract links from text",
      "extract urls from html",
      "social media link extractor",
      "link deduplicator",
      "link list exporter",
    ],
    canonicalPath: "/tools/social-link-extractor",
    indexable: true,
  },
} satisfies ToolDescriptor;