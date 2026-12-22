import { Globe } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const timezoneConverterManifest = {
  slug: "timezone-converter",
  path: "/tools/timezone-converter",
  name: "Timezone Converter",
  description:
    "Convert one instant across IANA timezones and find working-hours overlap between teams, using the browser Intl timezone database.",
  collection: "developer-data",
  icon: Globe,
  tags: [
    "timezone converter",
    "time zone converter",
    "iana timezone",
    "working hours overlap",
    "meeting time planner",
    "utc converter",
  ],
  actions: ["convert", "calculate", "compare"],
  topics: ["developer", "data"],
  inputTypes: ["text"],
  outputTypes: ["text", "report"],
  capabilities: ["copy", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Instant conversion and working-hours overlap calculations run in your browser through the Intl API. No dates, zones, or schedules are sent to ToolHub or another provider.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "The instant, selected timezones, and working-hours windows remain in page memory and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["timestamp-converter", "cron-helper", "ics-builder"],
  releasedAt: "2026-12-17",
  reviewedAt: "2026-12-17",
  limits: [
    {
      label: "Timezone database",
      value: "Uses the IANA timezone rules bundled with the browser's Intl implementation; historical and future offsets depend on the runtime's tz database",
    },
    {
      label: "Daylight saving",
      value: "Spring-forward gaps are shifted forward by the gap length; fall-back overlaps use the earlier occurrence",
    },
    {
      label: "Instant range",
      value: "Limited to instants that the browser Date object can represent",
    },
    {
      label: "Working-hours overlap",
      value: "Uses one shared working-hours window applied to every compared timezone on the selected UTC date",
    },
  ],
  seoMeta: {
    title: "Timezone Converter - Convert Instants and Find Overlap",
    description:
      "Convert an instant across IANA timezones and find working-hours overlap for distributed teams. Runs on-device with your browser's Intl timezone data.",
    primaryKeyword: "timezone converter",
    keywords: [
      "timezone converter",
      "iana timezone converter",
      "time zone overlap",
      "working hours overlap",
      "convert time across timezones",
    ],
    canonicalPath: "/tools/timezone-converter",
    indexable: true,
  },
} satisfies ToolDescriptor;