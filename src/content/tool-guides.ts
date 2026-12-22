import type { ToolSlug } from "@/lib/registry";
import type { ToolGuide } from "./guide-types";
import { developerDataGuides } from "./tool-guides/developer-data";
import { mediaLinksGuides } from "./tool-guides/media-links";
import { emailDeliverabilityGuides } from "./tool-guides/email-deliverability";
import { networkDnsGuides } from "./tool-guides/network-dns";
import { textContentGuides } from "./tool-guides/text-content";

export const toolGuides: Record<ToolSlug, ToolGuide> = {
  ...emailDeliverabilityGuides,
  ...networkDnsGuides,
  ...textContentGuides,
  ...developerDataGuides,
  ...mediaLinksGuides,
};

export function getToolGuide(slug: ToolSlug): ToolGuide {
  return toolGuides[slug];
}
