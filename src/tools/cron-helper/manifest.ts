import { Clock } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const cronHelperManifest = {
  slug: "cron-helper",
  path: "/tools/cron-helper",
  name: "Cron Expression Helper",
  description:
    "Parse and validate a standard 5-field cron expression, explain the schedule in plain language, and preview the next five run times in a chosen timezone.",
  collection: "developer-data",
  icon: Clock,
  tags: [
    "cron expression",
    "cron parser",
    "cron validator",
    "next run times",
    "crontab",
    "schedule preview",
  ],
  actions: ["validate", "calculate"],
  topics: ["developer", "data"],
  inputTypes: ["text"],
  outputTypes: ["text", "report"],
  capabilities: ["copy"],
  status: { state: "stable" },
  layout: "compact",
  processing: {
    execution: "on-device",
    summary:
      "Cron parsing, explanation, and next-run calculations run locally in your browser. Expressions and schedules are not uploaded.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Cron expressions and computed run times remain in page memory only and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["timestamp-converter", "json-formatter"],
  releasedAt: "2026-12-11",
  reviewedAt: "2026-12-12",
  limits: [
    {
      label: "Field set",
      value:
        "Supports standard 5-field cron only; seconds, years, and Quartz extensions are not accepted.",
    },
    {
      label: "Timezone behavior",
      value:
        "Next-run calculations use the browser timezone or a selected IANA zone and may differ from a server scheduler.",
    },
    {
      label: "No execution",
      value:
        "Previews schedules only and does not execute jobs, trigger webhooks, or manage crontab entries.",
    },
    {
      label: "Zone rules",
      value:
        "Offsets and daylight-saving transitions follow the IANA timezone data available to the browser.",
    },
  ],
  seoMeta: {
    title: "Cron Expression Helper - Next Run Times",
    description:
      "Parse and validate 5-field cron expressions, explain schedules in plain language, and preview the next five run times in any IANA timezone.",
    primaryKeyword: "cron expression helper",
    keywords: [
      "cron expression helper",
      "cron parser",
      "cron validator",
      "next cron run times",
      "crontab schedule preview",
    ],
    canonicalPath: "/tools/cron-helper",
    indexable: true,
  },
} satisfies ToolDescriptor;