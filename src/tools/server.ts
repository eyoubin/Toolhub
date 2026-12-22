import "server-only";

import type { ToolApiHandler, ToolSlug } from "@/lib/registry";
import { translateHandler } from "./html-translate/server/translate";
import { ipRangeLookupHandler } from "./ip-range-lookup/server/lookup";
import { goodwordsGenerateHandler } from "./goodwords/server/generate";
import { rdnsCheckerHandler } from "./rdns-checker/server/rdns";
import { senderScoreHandler } from "./sender-score/server/reputation";
import { portScanHandler } from "./port-checker/server/scan";
import { emailDnsHandler } from "./email-dns-analyzer/server/analyze";
import { dnsLookupHandler } from "./dns-lookup/server/lookup";

/**
 * Server-only API handlers, keyed by tool slug, served by
 * src/app/api/tools/[slug]/route.ts. Kept apart from the client registry
 * so handler code is never bundled into client JavaScript.
 */
export const toolApiHandlers = {
  "html-translate": translateHandler,
  "ip-range-lookup": ipRangeLookupHandler,
  goodwords: goodwordsGenerateHandler,
  "rdns-checker": rdnsCheckerHandler,
  "sender-score": senderScoreHandler,
  "port-checker": portScanHandler,
  "email-dns-analyzer": emailDnsHandler,
  "dns-lookup": dnsLookupHandler,
} satisfies Partial<Record<ToolSlug, ToolApiHandler>>;

export type ToolApiSlug = keyof typeof toolApiHandlers;

export const hasToolApiHandler = (slug: string): slug is ToolApiSlug =>
  Object.hasOwn(toolApiHandlers, slug);
