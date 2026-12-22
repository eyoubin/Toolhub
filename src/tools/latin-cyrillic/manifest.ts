import { Languages } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const latinCyrillicManifest = {
  slug: "latin-cyrillic-converter",
  path: "/tools/latin-cyrillic-converter",
  name: "Latin ↔ Cyrillic Toolkit",
  description:
    "Full transliteration across 13 standards, visual-twin swapping, mixed-script detection, normalization and homoglyph stress tests — all on-device.",
  collection: "text-content",
  icon: Languages,
  tags: [
    "transliteration",
    "romanization",
    "cyrillic",
    "latin",
    "homoglyph",
    "mixed script",
    "gost",
    "iso 9",
    "bgn/pcgn",
    "gaj",
    "russian",
    "ukrainian",
    "bulgarian",
    "serbian",
    "normalize",
  ],
  actions: ["analyze", "convert", "generate", "validate"],
  topics: ["text", "localization", "security"],
  inputTypes: ["text", "file"],
  outputTypes: ["text", "report"],
  capabilities: ["copy", "file-input", "worker"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Text conversion, script analysis, and stress-test generation run in your browser. Nothing is sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Input and output are not retained. Interface preferences may remain in this browser's local storage.",
      providerControlled: false,
    },
  },
  relatedTools: ["text-diff", "regex-tester", "html-translate"],
  releasedAt: "2026-11-04",
  reviewedAt: "2026-11-17",
  limits: [
    { label: "Transliteration standards", value: "13" },
    { label: "Large-input processing", value: "Web Worker" },
  ],
  seoMeta: {
    title: "Latin ↔ Cyrillic Text Toolkit",
    description:
      "Convert Latin ↔ Cyrillic with national and scientific standards, swap lookalike letters, detect mixed-script words and normalize text on-device.",
    primaryKeyword: "latin cyrillic converter",
    keywords: [
      "latin cyrillic converter",
      "cyrillic to latin",
      "latin to cyrillic",
      "transliteration",
      "translit",
      "homoglyph",
      "mixed script detection",
      "gost 7.79",
      "iso 9",
    ],
    canonicalPath: "/tools/latin-cyrillic-converter",
    indexable: true,
  },
} satisfies ToolDescriptor;
