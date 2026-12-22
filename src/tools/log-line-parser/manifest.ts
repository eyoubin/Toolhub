import { ScrollText } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const logLineParserManifest = {
  slug: "log-line-parser",
  path: "/tools/log-line-parser",
  name: "Log Line Parser",
  description:
    "Parse pasted nginx, JSON, and syslog-style log lines into a typed table with level, timestamp, message, and latency fields, then export the rows as CSV.",
  collection: "developer-data",
  icon: ScrollText,
  tags: [
    "log parser",
    "nginx logs",
    "syslog parser",
    "json logs",
    "csv export",
    "latency",
  ],
  actions: ["convert", "analyze"],
  topics: ["developer", "data", "text"],
  inputTypes: ["text"],
  outputTypes: ["csv", "text"],
  capabilities: ["copy", "download", "structured-results"],
  status: { state: "stable" },
  layout: "split",
  processing: {
    execution: "on-device",
    summary:
      "Log parsing and CSV generation run locally in your browser. Pasted lines are not sent to a server or tailed from a file.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Log text and parsed rows remain in page memory only and are discarded when the tool is reset or closed.",
      providerControlled: false,
    },
  },
  relatedTools: ["timestamp-converter", "csv-json"],
  releasedAt: "2026-12-10",
  reviewedAt: "2026-12-10",
  limits: [
    {
      label: "Heuristic formats",
      value:
        "Detection covers JSON objects with level, message, or time keys, nginx/apache combined lines, and syslog prefixes; ambiguous lines are kept as generic rows.",
    },
    {
      label: "Custom mapping",
      value:
        "Custom formats are not mapped; lines that match no known pattern stay as generic raw messages.",
    },
    {
      label: "No file tailing",
      value:
        "Parsing is limited to pasted text and files you open; it does not watch or tail files on your device.",
    },
    {
      label: "Field inference",
      value:
        "Time ranges use ISO and CLF timestamps only; other timestamp text is preserved but excluded from range stats.",
    },
  ],
  seoMeta: {
    title: "Log Line Parser - Convert logs to a table",
    description:
      "Turn nginx, JSON, and syslog lines into a structured table with timestamp, level, message, and latency columns, then download CSV locally.",
    primaryKeyword: "log line parser",
    keywords: [
      "log line parser",
      "nginx log parser",
      "syslog to csv",
      "json log viewer",
      "log table converter",
    ],
    canonicalPath: "/tools/log-line-parser",
    indexable: true,
  },
} satisfies ToolDescriptor;