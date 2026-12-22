import type { LucideIcon } from "lucide-react";

/** Canonical URL slugs shared by the catalog, runtime, and server registries. */
export const TOOL_SLUGS = [
  "latin-cyrillic-converter",
  "html-translate",
  "creative-to-template",
  "email-header-reverse",
  "ip-range-lookup",
  "goodwords",
  "html-viewer",
  "rdns-checker",
  "sender-score",
  "port-checker",
  "spam-trigger-checker",
  "email-dns-analyzer",
  "spintax-studio",
  "text-diff",
  "list-cleaner",
  "csv-json",
  "markdown-to-html",
  "hash-generator",
  "jwt-decoder",
  "subnet-calculator",
  "dns-lookup",
  "json-formatter",
  "regex-tester",
  "spreadsheet-converter",
  "spf-record-builder",
  "dmarc-policy-generator",
  "list-unsubscribe-generator",
  "ipv6-subnet-calculator",
  "timestamp-converter",
  "tracking-pixel-detector",
  "webhook-signature-verifier",
  "arf-parser",
  "eml-inspector",
  "utm-stripper",
  "secret-leak-scanner",
  "log-line-parser",
  "json-schema-validator",
  "ics-builder",
  "caa-record-builder",
  "xml-formatter",
  "cron-helper",
  "json-to-typescript",
  "svg-optimizer",
  "thread-splitter",
  "pdf-to-markdown",
  "pdf-page-toolkit",
  "html-table-extractor",
  "yaml-json",
  "bounce-dsn-parser",
  "json-diff",
  "jsonpath-tester",
  "json-schema-mock",
  "timezone-converter",
  "file-hash-verifier",
  "zip-inspector",
  "exif-viewer",
  "image-converter",
  "dkim-generator",
  "subject-preview",
  "social-link-inspector",
  "link-vault",
  "social-link-extractor",
  "embed-code-builder",
  "text-inspector",
  "regex-library",
  "curl-builder",
  "sql-formatter",
  "homoglyph-checker",
] as const;

export type ToolSlug = (typeof TOOL_SLUGS)[number];

export const TOOL_COLLECTIONS = [
  {
    id: "email-deliverability",
    label: "Email & Deliverability",
    description: "Build, inspect, and troubleshoot email campaigns and sending infrastructure.",
  },
  {
    id: "network-dns",
    label: "Network & DNS",
    description: "Inspect addresses, DNS records, subnets, ports, and network ownership.",
  },
  {
    id: "text-content",
    label: "Text & Content",
    description: "Transform, generate, compare, and prepare text for production workflows.",
  },
  {
    id: "developer-data",
    label: "Developer & Data",
    description: "Format, validate, convert, and inspect structured data and developer formats.",
  },
  {
    id: "files-documents",
    label: "Files & Documents",
    description: "Extract, convert, preview, and rebuild local documents in the browser.",
  },
  {
    id: "media-links",
    label: "Media & Links",
    description: "Inspect, save, extract, and embed links from social platforms without downloading media.",
  },
] as const;

export type ToolCollection = (typeof TOOL_COLLECTIONS)[number]["id"];

export const TOOL_ACTIONS = [
  "analyze",
  "beautify",
  "calculate",
  "clean",
  "compare",
  "convert",
  "decode",
  "format",
  "generate",
  "lookup",
  "minify",
  "scan",
  "test",
  "translate",
  "validate",
] as const;

export type ToolAction = (typeof TOOL_ACTIONS)[number];

export const TOOL_TOPICS = [
  "content",
  "data",
  "deliverability",
  "developer",
  "dns",
  "email",
  "html",
  "ip-addressing",
  "localization",
  "network",
  "security",
  "templates",
  "text",
] as const;

export type ToolTopic = (typeof TOOL_TOPICS)[number];

export const TOOL_DATA_TYPES = [
  "cidr",
  "csv",
  "dns-records",
  "domain",
  "email-header",
  "file",
  "hash",
  "html",
  "ip-address",
  "ip-range",
  "json",
  "jwt",
  "markdown",
  "port",
  "report",
  "template",
  "text",
] as const;

export type ToolDataType = (typeof TOOL_DATA_TYPES)[number];

export const TOOL_CAPABILITIES = [
  "batch",
  "cancel",
  "copy",
  "download",
  "file-input",
  "live-preview",
  "progress",
  "structured-results",
  "worker",
] as const;

export type ToolCapability = (typeof TOOL_CAPABILITIES)[number];

export type ToolExecutionMode =
  | "on-device"
  | "server"
  | "external-provider";

export type ToolLayout = "compact" | "split" | "wide-data";

export type ToolStatus =
  | { state: "stable" }
  | {
      state: "beta" | "limited" | "unavailable";
      note: string;
    };

export type ToolAppRetention = "none" | "request-only" | "memory-cache";

export interface ToolProviderDisclosure {
  name: string;
  role: string;
  privacyUrl?: `https://${string}`;
}

type NonEmptyReadonlyArray<T> = readonly [T, ...T[]];

interface ToolRetentionDisclosure {
  app: ToolAppRetention;
  details: string;
  providerControlled: boolean;
}

export type ToolProcessing =
  | {
      execution: "on-device";
      summary: string;
      dataSent: readonly [];
      providers: readonly [];
      retention: ToolRetentionDisclosure & {
        app: "none";
        providerControlled: false;
      };
    }
  | {
      execution: "server";
      summary: string;
      dataSent: NonEmptyReadonlyArray<string>;
      providers: readonly [];
      retention: ToolRetentionDisclosure & {
        app: "request-only" | "memory-cache";
        providerControlled: false;
      };
    }
  | {
      execution: "external-provider";
      summary: string;
      dataSent: NonEmptyReadonlyArray<string>;
      providers: NonEmptyReadonlyArray<ToolProviderDisclosure>;
      retention: ToolRetentionDisclosure & {
        app: "request-only" | "memory-cache";
        providerControlled: true;
      };
    };

export interface ToolLimit {
  label: string;
  value: string;
}

export interface ToolSEO {
  title: string;
  description: string;
  primaryKeyword: string;
  keywords: NonEmptyReadonlyArray<string>;
  canonicalPath: `/tools/${ToolSlug}`;
  indexable: boolean;
}

export interface ToolDescriptor {
  /** kebab-case URL slug, unique across the catalog */
  slug: ToolSlug;
  /** Stable public URL for links and canonical metadata. */
  path: `/tools/${ToolSlug}`;
  name: string;
  description: string;
  collection: ToolCollection;
  icon: LucideIcon;
  /** Extra terms matched by catalog and command-palette search. */
  tags: NonEmptyReadonlyArray<string>;
  actions: NonEmptyReadonlyArray<ToolAction>;
  topics: NonEmptyReadonlyArray<ToolTopic>;
  inputTypes: NonEmptyReadonlyArray<ToolDataType>;
  outputTypes: NonEmptyReadonlyArray<ToolDataType>;
  capabilities: readonly ToolCapability[];
  status: ToolStatus;
  layout: ToolLayout;
  processing: ToolProcessing;
  relatedTools: NonEmptyReadonlyArray<ToolSlug>;
  /** Optional catalog-driven follow-up tools rendered on the tool page. */
  nextSteps?: readonly { slug: ToolSlug; label: string }[];
  releasedAt: `${number}-${number}-${number}`;
  reviewedAt: `${number}-${number}-${number}`;
  limits: readonly ToolLimit[];
  /**
   * Optional browser-storage disclosure for tools that persist user presets in
   * localStorage. Rendered on /privacy so the matrix stays generated from
   * catalog metadata; tools without presets simply omit the field.
   */
  storage?: {
    readonly scope: "browser-local";
    /** Short label naming what is stored, e.g. "Saved presets". */
    readonly label: string;
    /** Honest detail: what is stored, that it stays in this browser, and how it is cleared. */
    readonly detail: string;
  };
  seoMeta: ToolSEO;
}

export type ToolApiHandler = (request: Request) => Promise<Response>;

export const collectionLabel = (id: ToolCollection): string =>
  TOOL_COLLECTIONS.find((collection) => collection.id === id)?.label ?? id;

export const executionLabel = (mode: ToolExecutionMode): string => {
  switch (mode) {
    case "on-device":
      return "On-device";
    case "server":
      return "Server lookup";
    case "external-provider":
      return "External provider";
  }
};

/** Planned tools can share the same lightweight search and collection model. */
export const UPCOMING_TOOLS: ReadonlyArray<{
  name: string;
  description: string;
  collection: ToolCollection;
}> = [];

/** Every-term search across public catalog metadata only. */
export function searchTools<
  T extends {
    name: string;
    description: string;
    tags?: readonly string[];
    actions?: readonly ToolAction[];
    topics?: readonly ToolTopic[];
    inputTypes?: readonly ToolDataType[];
    outputTypes?: readonly ToolDataType[];
    capabilities?: readonly ToolCapability[];
    collection: ToolCollection;
  },
>(items: readonly T[], query: string): T[] {
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (terms.length === 0) return [...items];

  return items.filter((item) => {
    const haystack = [
      item.name,
      item.description,
      collectionLabel(item.collection),
      ...(item.tags ?? []),
      ...(item.actions ?? []),
      ...(item.topics ?? []),
      ...(item.inputTypes ?? []),
      ...(item.outputTypes ?? []),
      ...(item.capabilities ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}
