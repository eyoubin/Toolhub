import { Clock } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const timestampConverterManifest = {
  slug: "timestamp-converter",
  path: "/tools/timestamp-converter",
  name: "Timestamp & Epoch Converter",
  description:
    "Convert epoch seconds and milliseconds to and from ISO 8601 in both directions, with timezone conversion and relative display such as \"3 hours ago\" via Intl.",
  collection: "developer-data",
  icon: Clock,
  tags: [
    "timestamp converter",
    "epoch converter",
    "unix timestamp",
    "epoch to iso 8601",
    "iso to epoch",
    "timezone conversion",
    "relative time",
  ],
  actions: ["convert", "format"],
  topics: ["developer", "data"],
  inputTypes: ["text"],
  outputTypes: ["text", "report"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "compact",
  processing: {
    execution: "on-device",
    summary:
      "Timestamp, ISO 8601, timezone, and relative formatting run in your browser through the Intl API. Inputs are not sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "Timestamps and timezone inputs are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["jwt-decoder", "json-formatter"],
  releasedAt: "2026-11-18",
  reviewedAt: "2026-11-18",
  limits: [
    {
      label: "Timezone database",
      value: "Conversion uses the browser's Intl database",
    },
    {
      label: "Historical accuracy",
      value: "Offsets for past dates depend on the device's Intl rules and may vary between devices",
    },
  ],
  seoMeta: {
    title: "Timestamp & Epoch Converter — epoch ⇄ ISO 8601 with timezones",
    description:
      "Convert epoch seconds and milliseconds to and from ISO 8601, switch timezones, and show relative time like \"3 hours ago\" via Intl, entirely on-device.",
    primaryKeyword: "timestamp converter",
    keywords: [
      "timestamp converter",
      "epoch converter",
      "unix timestamp to date",
      "epoch to iso 8601",
      "iso to epoch",
    ],
    canonicalPath: "/tools/timestamp-converter",
    indexable: true,
  },
} satisfies ToolDescriptor;
