import { WrapText } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const threadSplitterManifest = {
  slug: "thread-splitter",
  path: "/tools/thread-splitter",
  name: "Thread & Post Splitter",
  description:
    "Split long text into numbered posts at sentence or paragraph boundaries with per-post character counts and configurable limits for X, Bluesky, Mastodon, LinkedIn, or a custom target.",
  collection: "text-content",
  icon: WrapText,
  tags: [
    "thread splitter",
    "post splitter",
    "twitter thread",
    "bluesky thread",
    "mastodon post",
    "character counter",
  ],
  actions: ["format", "generate"],
  topics: ["content", "text"],
  inputTypes: ["text"],
  outputTypes: ["text"],
  capabilities: ["copy", "download"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Text splitting and character counting run locally in your browser. Drafts and generated posts are not uploaded.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Source text and split posts remain in page memory only and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["text-diff", "list-cleaner"],
  releasedAt: "2026-12-11",
  reviewedAt: "2026-12-12",
  limits: [
    {
      label: "Split heuristics",
      value:
        "Splits are heuristic and may break links, mentions, or markdown formatting.",
    },
    {
      label: "Counting rules",
      value:
        "Platform counting rules differ for URLs, emoji, and handles, so counts may not match each network exactly.",
    },
    {
      label: "No publishing",
      value:
        "No publishing or scheduling; posts are prepared locally for review and copying.",
    },
  ],
  seoMeta: {
    title: "Thread and Post Splitter",
    description:
      "Split long text into numbered posts at sentence or paragraph boundaries with per-post character counts for X, Bluesky, Mastodon, LinkedIn, or custom limits.",
    primaryKeyword: "thread splitter",
    keywords: [
      "thread splitter",
      "post splitter",
      "twitter thread maker",
      "bluesky character limit",
      "mastodon post splitter",
    ],
    canonicalPath: "/tools/thread-splitter",
    indexable: true,
  },
} satisfies ToolDescriptor;