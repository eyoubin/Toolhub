"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { ToolSlug } from "@/lib/registry";

function RuntimeFallback() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading tool">
      <Skeleton className="h-10 w-full rounded-lg" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}

/**
 * Every dynamic import is explicit, inside its dynamic() call, and at module
 * scope so Next.js can map, split, and preload each selected tool runtime.
 */
export const toolRuntimeMap = {
  "latin-cyrillic-converter": dynamic(
    () => import("./latin-cyrillic/components/latin-cyrillic-root"),
    { loading: RuntimeFallback },
  ),
  "html-translate": dynamic(
    () => import("./html-translate/components/html-translate-tool"),
    { loading: RuntimeFallback },
  ),
  "creative-to-template": dynamic(
    () => import("./creative-to-template/components/creative-to-template-tool"),
    { loading: RuntimeFallback },
  ),
  "email-header-reverse": dynamic(
    () => import("./email-header-reverse/components/email-header-reverse-tool"),
    { loading: RuntimeFallback },
  ),
  "ip-range-lookup": dynamic(
    () => import("./ip-range-lookup/components/ip-range-lookup-tool"),
    { loading: RuntimeFallback },
  ),
  goodwords: dynamic(() => import("./goodwords/components/goodwords-tool"), {
    loading: RuntimeFallback,
  }),
  "html-viewer": dynamic(
    () => import("./html-viewer/components/html-viewer-tool"),
    { loading: RuntimeFallback },
  ),
  "rdns-checker": dynamic(
    () => import("./rdns-checker/components/rdns-checker-tool"),
    { loading: RuntimeFallback },
  ),
  "sender-score": dynamic(
    () => import("./sender-score/components/sender-score-tool"),
    { loading: RuntimeFallback },
  ),
  "port-checker": dynamic(
    () => import("./port-checker/components/port-checker-tool"),
    { loading: RuntimeFallback },
  ),
  "spam-trigger-checker": dynamic(
    () => import("./spam-trigger-checker/components/spam-trigger-tool"),
    { loading: RuntimeFallback },
  ),
  "email-dns-analyzer": dynamic(
    () => import("./email-dns-analyzer/components/email-dns-tool"),
    { loading: RuntimeFallback },
  ),
  "spintax-studio": dynamic(
    () => import("./spintax-studio/components/spintax-studio-tool"),
    { loading: RuntimeFallback },
  ),
  "text-diff": dynamic(() => import("./text-diff/components/text-diff-tool"), {
    loading: RuntimeFallback,
  }),
  "list-cleaner": dynamic(
    () => import("./list-cleaner/components/list-cleaner-tool"),
    { loading: RuntimeFallback },
  ),
  "csv-json": dynamic(() => import("./csv-json/components/csv-json-tool"), {
    loading: RuntimeFallback,
  }),
  "markdown-to-html": dynamic(
    () => import("./markdown-to-html/components/markdown-to-html-tool"),
    { loading: RuntimeFallback },
  ),
  "hash-generator": dynamic(
    () => import("./hash-generator/components/hash-generator-tool"),
    { loading: RuntimeFallback },
  ),
  "jwt-decoder": dynamic(
    () => import("./jwt-decoder/components/jwt-decoder-tool"),
    { loading: RuntimeFallback },
  ),
  "subnet-calculator": dynamic(
    () => import("./subnet-calculator/components/subnet-calculator-tool"),
    { loading: RuntimeFallback },
  ),
  "dns-lookup": dynamic(() => import("./dns-lookup/components/dns-lookup-tool"), {
    loading: RuntimeFallback,
  }),
  "json-formatter": dynamic(
    () => import("./json-formatter/components/json-formatter-tool"),
    { loading: RuntimeFallback },
  ),
  "regex-tester": dynamic(
    () => import("./regex-tester/components/regex-tester-tool"),
    { loading: RuntimeFallback },
  ),
  "spreadsheet-converter": dynamic(
    () => import("./spreadsheet-converter/components/spreadsheet-converter-tool"),
    { loading: RuntimeFallback },
  ),
  "spf-record-builder": dynamic(
    () => import("./spf-record-builder/components/spf-record-builder-tool"),
    { loading: RuntimeFallback },
  ),
  "dmarc-policy-generator": dynamic(
    () => import("./dmarc-policy-generator/components/dmarc-policy-generator-tool"),
    { loading: RuntimeFallback },
  ),
  "list-unsubscribe-generator": dynamic(
    () => import("./list-unsubscribe-generator/components/list-unsubscribe-generator-tool"),
    { loading: RuntimeFallback },
  ),
  "ipv6-subnet-calculator": dynamic(
    () => import("./ipv6-subnet-calculator/components/ipv6-subnet-calculator-tool"),
    { loading: RuntimeFallback },
  ),
  "timestamp-converter": dynamic(
    () => import("./timestamp-converter/components/timestamp-converter-tool"),
    { loading: RuntimeFallback },
  ),
  "tracking-pixel-detector": dynamic(
    () => import("./tracking-pixel-detector/components/tracking-pixel-detector-tool"),
    { loading: RuntimeFallback },
  ),
  "webhook-signature-verifier": dynamic(
    () => import("./webhook-signature-verifier/components/webhook-signature-verifier-tool"),
    { loading: RuntimeFallback },
  ),
  "arf-parser": dynamic(
    () => import("./arf-parser/components/arf-parser-tool"),
    { loading: RuntimeFallback },
  ),
  "eml-inspector": dynamic(
    () => import("./eml-inspector/components/eml-inspector-tool"),
    { loading: RuntimeFallback },
  ),
  "utm-stripper": dynamic(
    () => import("./utm-stripper/components/utm-stripper-tool"),
    { loading: RuntimeFallback },
  ),
  "secret-leak-scanner": dynamic(
    () => import("./secret-leak-scanner/components/secret-leak-scanner-tool"),
    { loading: RuntimeFallback },
  ),
  "log-line-parser": dynamic(
    () => import("./log-line-parser/components/log-line-parser-tool"),
    { loading: RuntimeFallback },
  ),
  "json-schema-validator": dynamic(
    () => import("./json-schema-validator/components/json-schema-validator-tool"),
    { loading: RuntimeFallback },
  ),
  "ics-builder": dynamic(
    () => import("./ics-builder/components/ics-builder-tool"),
    { loading: RuntimeFallback },
  ),
  "caa-record-builder": dynamic(
    () => import("./caa-record-builder/components/caa-record-builder-tool"),
    { loading: RuntimeFallback },
  ),
  "xml-formatter": dynamic(
    () => import("./xml-formatter/components/xml-formatter-tool"),
    { loading: RuntimeFallback },
  ),
  "cron-helper": dynamic(
    () => import("./cron-helper/components/cron-helper-tool"),
    { loading: RuntimeFallback },
  ),
  "json-to-typescript": dynamic(
    () => import("./json-to-typescript/components/json-to-typescript-tool"),
    { loading: RuntimeFallback },
  ),
  "svg-optimizer": dynamic(
    () => import("./svg-optimizer/components/svg-optimizer-tool"),
    { loading: RuntimeFallback },
  ),
  "thread-splitter": dynamic(
    () => import("./thread-splitter/components/thread-splitter-tool"),
    { loading: RuntimeFallback },
  ),
  "pdf-to-markdown": dynamic(
    () => import("./pdf-to-markdown/components/pdf-to-markdown-tool"),
    { loading: RuntimeFallback },
  ),
  "pdf-page-toolkit": dynamic(
    () => import("./pdf-page-toolkit/components/pdf-page-toolkit-tool"),
    { loading: RuntimeFallback },
  ),
  "html-table-extractor": dynamic(
    () => import("./html-table-extractor/components/html-table-extractor-tool"),
    { loading: RuntimeFallback },
  ),
  "yaml-json": dynamic(
    () => import("./yaml-json/components/yaml-json-tool"),
    { loading: RuntimeFallback },
  ),
  "bounce-dsn-parser": dynamic(
    () => import("./bounce-dsn-parser/components/bounce-dsn-parser-tool"),
    { loading: RuntimeFallback },
  ),
  "json-diff": dynamic(
    () => import("./json-diff/components/json-diff-tool"),
    { loading: RuntimeFallback },
  ),
  "jsonpath-tester": dynamic(
    () => import("./jsonpath-tester/components/jsonpath-tester-tool"),
    { loading: RuntimeFallback },
  ),
  "json-schema-mock": dynamic(
    () => import("./json-schema-mock/components/json-schema-mock-tool"),
    { loading: RuntimeFallback },
  ),
  "timezone-converter": dynamic(
    () => import("./timezone-converter/components/timezone-converter-tool"),
    { loading: RuntimeFallback },
  ),
  "file-hash-verifier": dynamic(
    () => import("./file-hash-verifier/components/file-hash-verifier-tool"),
    { loading: RuntimeFallback },
  ),
  "zip-inspector": dynamic(
    () => import("./zip-inspector/components/zip-inspector-tool"),
    { loading: RuntimeFallback },
  ),
  "exif-viewer": dynamic(
    () => import("./exif-viewer/components/exif-viewer-tool"),
    { loading: RuntimeFallback },
  ),
  "image-converter": dynamic(
    () => import("./image-converter/components/image-converter-tool"),
    { loading: RuntimeFallback },
  ),
  "dkim-generator": dynamic(
    () => import("./dkim-generator/components/dkim-generator-tool"),
    { loading: RuntimeFallback },
  ),
  "subject-preview": dynamic(
    () => import("./subject-preview/components/subject-preview-tool"),
    { loading: RuntimeFallback },
  ),
  "social-link-inspector": dynamic(
    () => import("./social-link-inspector/components/social-link-inspector-tool"),
    { loading: RuntimeFallback },
  ),
  "link-vault": dynamic(
    () => import("./link-vault/components/link-vault-tool"),
    { loading: RuntimeFallback },
  ),
  "social-link-extractor": dynamic(
    () => import("./social-link-extractor/components/social-link-extractor-tool"),
    { loading: RuntimeFallback },
  ),
  "embed-code-builder": dynamic(
    () => import("./embed-code-builder/components/embed-code-builder-tool"),
    { loading: RuntimeFallback },
  ),
  "text-inspector": dynamic(
    () => import("./text-inspector/components/text-inspector-tool"),
    { loading: RuntimeFallback },
  ),
  "regex-library": dynamic(
    () => import("./regex-library/components/regex-library-tool"),
    { loading: RuntimeFallback },
  ),
  "curl-builder": dynamic(
    () => import("./curl-builder/components/curl-builder-tool"),
    { loading: RuntimeFallback },
  ),
  "sql-formatter": dynamic(
    () => import("./sql-formatter/components/sql-formatter-tool"),
    { loading: RuntimeFallback },
  ),
  "homoglyph-checker": dynamic(
    () => import("./homoglyph-checker/components/homoglyph-checker-tool"),
    { loading: RuntimeFallback },
  ),
} satisfies Record<ToolSlug, ComponentType>;

export function ToolRuntime({ slug }: { slug: ToolSlug }) {
  const Runtime = toolRuntimeMap[slug];
  return <Runtime />;
}
