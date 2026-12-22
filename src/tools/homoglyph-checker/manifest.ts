import { ShieldAlert } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const homoglyphCheckerManifest = {
  slug: "homoglyph-checker",
  path: "/tools/homoglyph-checker",
  name: "Homoglyph Checker",
  description:
    "Detect mixed-script confusable characters, Cyrillic and Greek lookalikes, punycode domains, and invisible or control characters in text, emails, and URLs.",
  collection: "email-deliverability",
  icon: ShieldAlert,
  tags: [
    "homoglyph checker",
    "confusable characters",
    "cyrillic lookalike detector",
    "mixed script detection",
    "punycode domain checker",
    "invisible character scanner",
    "idn spoofing",
  ],
  actions: ["analyze", "scan"],
  topics: ["security", "email", "deliverability", "text"],
  inputTypes: ["text"],
  outputTypes: ["report"],
  capabilities: ["copy", "live-preview", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Script detection, confusable matching, punycode decoding, and hidden character scanning run heuristically in your browser. Nothing is sent to ToolHub or another provider and no network lookup is performed.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Submitted text, emails, URLs, and findings remain in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["subject-preview", "spam-trigger-checker", "email-header-reverse"],
  releasedAt: "2026-12-20",
  reviewedAt: "2026-12-20",
  limits: [
    { label: "Input size", value: "Up to 64 KB of text, email addresses, or URLs per check" },
    { label: "Method", value: "Heuristic confusable tables and script ranges only; findings are not proof of malicious intent" },
    { label: "Network", value: "No DNS, WHOIS, reputation, or certificate lookups are performed" },
    { label: "Coverage", value: "Rare scripts, newly assigned code points, and visual lookalikes outside the table may not be flagged" },
  ],
  seoMeta: {
    title: "Homoglyph Checker - Mixed-Script and Confusable Character Detector",
    description:
      "Scan text, email addresses, and URLs on-device for Cyrillic and Greek lookalikes, mixed-script confusables, punycode domains, and invisible control characters.",
    primaryKeyword: "homoglyph checker",
    keywords: [
      "homoglyph checker",
      "mixed script detector",
      "cyrillic lookalike checker",
      "confusable character scanner",
      "punycode domain detector",
      "invisible character checker",
    ],
    canonicalPath: "/tools/homoglyph-checker",
    indexable: true,
  },
} satisfies ToolDescriptor;
