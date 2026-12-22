import { Shuffle } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const creativeToTemplateManifest = {
  slug: "creative-to-template",
  path: "/tools/creative-to-template",
  name: "Creative → Template Converter",
  description:
    "Turn an email creative into a neutral test template while keeping its tags, links, layout, and protected placeholders intact.",
  collection: "email-deliverability",
  icon: Shuffle,
  tags: [
    "template",
    "creative",
    "email",
    "seed",
    "inbox test",
    "deliverability",
    "spam filter",
    "lorem",
  ],
  actions: ["convert", "generate"],
  topics: ["email", "html", "templates", "deliverability"],
  inputTypes: ["html", "text", "file"],
  outputTypes: ["template", "html", "text"],
  capabilities: ["copy", "download", "file-input"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Template generation runs in your browser. Creative content, links, and placeholders are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Creative input and generated templates are not retained. Interface preferences may remain in this browser's local storage.",
      providerControlled: false,
    },
  },
  relatedTools: ["spam-trigger-checker", "html-viewer", "html-translate"],
  releasedAt: "2026-11-04",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Template output", value: "Produces one reusable template; per-campaign variant generation belongs in Spintax Studio" },
  ],
  seoMeta: {
    title: "Creative → Template Converter",
    description:
      "Convert an email creative into a neutral test template while preserving its HTML structure, layout, links, and protected placeholders on-device.",
    primaryKeyword: "email creative template converter",
    keywords: [
      "email creative template converter",
      "email template",
      "creative converter",
      "inbox placement test",
      "seed test",
      "neutral email copy",
    ],
    canonicalPath: "/tools/creative-to-template",
    indexable: true,
  },
} satisfies ToolDescriptor;
