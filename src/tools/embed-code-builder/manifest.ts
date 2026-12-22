import { CodeXml } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const embedCodeBuilderManifest = {
  slug: "embed-code-builder",
  path: "/tools/embed-code-builder",
  name: "Social Embed Builder",
  description:
    "Build official embed snippets as copyable text for YouTube, X, Instagram, Facebook, and TikTok post or video links without loading them.",
  collection: "media-links",
  icon: CodeXml,
  tags: [
    "embed code generator",
    "social embed builder",
    "youtube embed",
    "twitter embed code",
    "instagram embed",
    "facebook embed",
    "tiktok embed",
    "iframe snippet",
  ],
  actions: ["format", "generate"],
  topics: ["content", "developer", "html"],
  inputTypes: ["text"],
  outputTypes: ["html", "text"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Embed markup is assembled as plain text in your browser from the pasted URL. The workspace does not load the platform, inject scripts, or request any media.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "The pasted URL and generated snippet stay in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: [
    "social-link-inspector",
    "link-vault",
    "social-link-extractor",
  ],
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
        "Supports YouTube, X/Twitter, Instagram, Facebook, and TikTok post or video link shapes only",
    },
    {
      label: "Preview",
      value:
        "Snippets are generated as text only and are not rendered or tested inside the workspace",
    },
    {
      label: "Third-party loading",
      value:
        "Once pasted into a site, the embed requests frames, scripts, and media from the platform, not from ToolHub",
    },
  ],
  seoMeta: {
    title: "Social Embed Builder - Official Embed Code Generator",
    description:
      "Generate copyable embed snippets as text for YouTube, X/Twitter, Instagram, Facebook, and TikTok links on-device, with an optional YouTube nocookie domain.",
    primaryKeyword: "social embed builder",
    keywords: [
      "social embed builder",
      "embed code generator",
      "youtube embed code",
      "twitter embed generator",
      "instagram embed code",
      "facebook embed iframe",
      "tiktok embed code",
    ],
    canonicalPath: "/tools/embed-code-builder",
    indexable: true,
  },
} satisfies ToolDescriptor;