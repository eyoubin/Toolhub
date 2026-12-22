import { CalendarPlus } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

export const icsBuilderManifest = {
  slug: "ics-builder",
  path: "/tools/ics-builder",
  name: "iCalendar Event Builder",
  description:
    "Build an RFC 5545 iCalendar event or validate an existing .ics entry with UID, DTSTAMP, DTSTART/DTEND, timezone, and reminder fields.",
  collection: "text-content",
  icon: CalendarPlus,
  tags: [
    "ics builder",
    "icalendar",
    "rfc 5545",
    "calendar event",
    "ics validator",
    "timezone",
  ],
  actions: ["generate", "validate"],
  topics: ["text", "content", "data"],
  inputTypes: ["text"],
  outputTypes: ["text"],
  capabilities: ["copy", "download"],
  status: { state: "stable" },
  layout: "compact",
  processing: {
    execution: "on-device",
    summary:
      "iCalendar text is generated, parsed, and validated locally in your browser. The tool never sends invitations or publishes events.",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details:
        "Event details and imported calendar text stay in page memory only and are not retained by ToolHub.",
      providerControlled: false,
    },
  },
  relatedTools: ["text-diff", "list-cleaner"],
  releasedAt: "2026-12-10",
  reviewedAt: "2026-12-10",
  limits: [
    {
      label: "Text only",
      value:
        "Produces and parses .ics text only; it does not send invitations, schedule delivery, or contact a calendar service.",
    },
    {
      label: "Calendar verification",
      value:
        "Timezone, recurrence, and reminder edge cases should be verified in the target calendar before use.",
    },
    {
      label: "Line folding",
      value:
        "Long content lines must be folded and unfolded correctly according to RFC 5545.",
    },
    {
      label: "Validation scope",
      value:
        "Checks iCalendar structure and fields but cannot guarantee identical behavior in every calendar client.",
    },
  ],
  seoMeta: {
    title: "iCalendar Event Builder and Validator",
    description:
      "Create or validate RFC 5545 iCalendar event text with timezone, UID, DTSTAMP, date, and reminder fields without sending invitations.",
    primaryKeyword: "ics calendar builder",
    keywords: [
      "ics calendar builder",
      "icalendar event generator",
      "ics validator",
      "rfc 5545",
      "calendar file builder",
    ],
    canonicalPath: "/tools/ics-builder",
    indexable: true,
  },
} satisfies ToolDescriptor;