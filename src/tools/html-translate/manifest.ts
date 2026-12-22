import { Globe } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const htmlTranslateManifest = {
  slug: "html-translate",
  path: "/tools/html-translate",
  name: "HTML Creative Translator",
  description:
    "Detect the language of an HTML block's text content and translate it to any of 37 languages while keeping the markup intact.",
  collection: "email-deliverability",
  icon: Globe,
  tags: [
    "translate",
    "translation",
    "html",
    "language detection",
    "localization",
    "i18n",
    "email",
  ],
  actions: ["translate", "convert"],
  topics: ["email", "html", "localization"],
  inputTypes: ["html", "file"],
  outputTypes: ["html"],
  capabilities: ["copy", "download", "file-input", "progress"],
  status: {
    state: "beta",
    note: "Translation availability and output quality depend on the configured external provider.",
  },
  layout: "split",
  processing: {
    execution: "external-provider",
    summary:
      "Only extracted text segments, language choices, and protected-token placeholders are sent through the ToolHub server to the configured translation provider. HTML tags and attributes stay in your browser.",
    dataSent: ["Extracted text segments", "Source language", "Target language"],
    providers: [
      { name: "Google Translate", role: "Default text translation provider" },
      { name: "DeepL", role: "Optional configured text translation provider" },
    ],
    retention: {
      app: "memory-cache",
      details:
        "Successful segment translations can remain in the server's in-memory cache for up to 24 hours; the cache is not durable.",
      providerControlled: true,
    },
  },
  relatedTools: ["html-viewer", "creative-to-template", "latin-cyrillic-converter"],
  releasedAt: "2026-11-04",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Languages", value: "37" },
    { label: "Text per request", value: "200,000 characters" },
    { label: "Segments per request", value: "400" },
  ],
  seoMeta: {
    title: "HTML Translator — detect and translate text content",
    description:
      "Translate the visible text in HTML into 37 languages while tags, attributes, URLs, and protected template tokens remain intact.",
    primaryKeyword: "html translator",
    keywords: [
      "html translator",
      "html translate",
      "translate html email",
      "language detection",
      "email localization",
    ],
    canonicalPath: "/tools/html-translate",
    indexable: false,
  },
} satisfies ToolDescriptor;
