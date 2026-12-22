import { Bookmark } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const linkVaultManifest = {
  slug: "link-vault",
  path: "/tools/link-vault",
  name: "Watch-Later Link Vault",
  description:
    "Save canonical links with a title, note, tags, and watched status in browser localStorage, with search, JSON or CSV export, and JSON import.",
  collection: "media-links",
  icon: Bookmark,
  tags: [
    "watch later",
    "link vault",
    "saved links",
    "bookmark manager",
    "social links",
    "link library",
    "localstorage",
  ],
  actions: ["clean", "convert"],
  topics: ["content", "data", "text"],
  inputTypes: ["text", "json"],
  outputTypes: ["json", "csv", "text"],
  capabilities: ["copy", "download", "live-preview", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Saved links, titles, notes, tags, and watched flags are managed in your browser and stored only in this browser's localStorage. There is no account, sync service, or provider request.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "The vault is saved by your own browser and is not retained by ToolHub. Removing entries or clearing site data deletes the stored copy.",
      providerControlled: false,
    },
  },
  storage: {
    scope: "browser-local",
    label: "Saved links",
    detail:
      "Watch-later entries including canonical URL, title, note, tags, and watched status are stored in this browser's localStorage only. There is no account or cross-device sync. Deleting entries in the vault or clearing site data removes them. Never transmitted to ToolHub or any provider.",
  },
  relatedTools: [
    "social-link-inspector",
    "social-link-extractor",
    "embed-code-builder",
  ],
  releasedAt: "2026-12-18",
  reviewedAt: "2026-12-18",
  limits: [
    {
      label: "Saved items",
      value: "Up to 500 saved links in browser storage",
    },
    {
      label: "Notes",
      value: "Notes are capped at 1,000 characters per saved link",
    },
    {
      label: "Tags",
      value: "Up to 10 tags per saved link",
    },
    {
      label: "Storage scope",
      value:
        "Local to this browser only; there is no account or sync, and clearing site data removes the vault",
    },
    {
      label: "Import",
      value: "JSON import only; CSV export cannot be re-imported",
    },
  ],
  seoMeta: {
    title: "Watch-Later Link Vault - Save Social Links Locally",
    description:
      "Save canonical links with titles, notes, tags, and watched status in browser localStorage only, then search, filter, and export JSON or CSV on-device.",
    primaryKeyword: "watch later link vault",
    keywords: [
      "watch later link vault",
      "saved links manager",
      "local link bookmarks",
      "social link library",
      "watch later list",
      "offline bookmark vault",
    ],
    canonicalPath: "/tools/link-vault",
    indexable: true,
  },
} satisfies ToolDescriptor;