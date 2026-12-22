import type { Metadata } from "next";
import type {
  ToolCollection,
  ToolDescriptor,
  ToolExecutionMode,
} from "@/lib/registry";
import { collectionLabel } from "@/lib/registry";
import {
  absoluteUrl,
  getSiteUrl,
  SITE_DESCRIPTION,
  SITE_LANGUAGE,
  SITE_LOCALE,
  SITE_NAME,
  SITE_TAGLINE,
  SOCIAL_IMAGE_SIZE,
} from "@/lib/site";

export type SitePath = `/${string}`;

export type JsonLdPrimitive = string | number | boolean | null;
export type JsonLdValue =
  | JsonLdPrimitive
  | JsonLdObject
  | readonly JsonLdValue[];
export interface JsonLdObject {
  readonly [key: string]: JsonLdValue | undefined;
}

export interface SeoMetadataInput {
  title: string;
  description: string;
  path: SitePath;
  keywords?: readonly string[];
  indexable?: boolean;
  imageAlt?: string;
}

export interface BreadcrumbItem {
  name: string;
  path: SitePath;
}

export interface CollectionListItem {
  name: string;
  path: SitePath;
  description?: string;
}

export interface CollectionJsonLdInput {
  name: string;
  description: string;
  path: SitePath;
  items: readonly CollectionListItem[];
}

export interface FaqItem {
  question: string;
  answer: string;
}

const INDEX_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    noimageindex: false,
    "max-video-preview": -1,
    "max-image-preview": "large",
    "max-snippet": -1,
  },
};

const NOINDEX_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: false,
  follow: false,
  noarchive: true,
  googleBot: {
    index: false,
    follow: false,
    noarchive: true,
    noimageindex: true,
  },
};

function assertSitePath(path: string): asserts path is SitePath {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new TypeError(`Canonical paths must be site-relative: ${path}`);
  }
}

/** Resolve a clean, same-origin canonical URL with no query or fragment. */
export function canonicalUrl(path: SitePath = "/"): string {
  assertSitePath(path);
  const siteUrl = getSiteUrl();
  const canonical = new URL(path, siteUrl);
  if (canonical.origin !== siteUrl.origin) {
    throw new TypeError(`Canonical paths must stay on ${siteUrl.origin}: ${path}`);
  }
  canonical.search = "";
  canonical.hash = "";
  if (canonical.pathname.length > 1) {
    canonical.pathname = canonical.pathname.replace(/\/+$/, "");
  }
  return canonical.toString();
}

export function pageRobots(
  indexable = true,
): NonNullable<Metadata["robots"]> {
  return indexable ? INDEX_ROBOTS : NOINDEX_ROBOTS;
}

/**
 * Build the full per-page metadata object. Nested Open Graph, Twitter, and
 * robots fields are deliberately complete because Next metadata merges them
 * shallowly between route segments.
 */
export function createSeoMetadata({
  title,
  description,
  path,
  keywords = [],
  indexable = true,
  imageAlt = `${SITE_NAME} — ${SITE_TAGLINE}`,
}: SeoMetadataInput): Metadata {
  const canonical = canonicalUrl(path);
  const openGraphImage = absoluteUrl("/opengraph-image");
  const twitterImage = absoluteUrl("/twitter-image");

  return {
    metadataBase: getSiteUrl(),
    title,
    description,
    applicationName: SITE_NAME,
    keywords: [...keywords],
    alternates: { canonical },
    robots: pageRobots(indexable),
    openGraph: {
      type: "website",
      locale: SITE_LOCALE,
      url: canonical,
      siteName: SITE_NAME,
      title,
      description,
      images: [
        {
          url: openGraphImage,
          ...SOCIAL_IMAGE_SIZE,
          alt: imageAlt,
          type: "image/png",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [
        {
          url: twitterImage,
          ...SOCIAL_IMAGE_SIZE,
          alt: imageAlt,
          type: "image/png",
        },
      ],
    },
  };
}

export function isIndexableTool(tool: ToolDescriptor): boolean {
  return tool.status.state === "stable" && tool.seoMeta.indexable;
}

export function createToolMetadata(tool: ToolDescriptor): Metadata {
  return createSeoMetadata({
    title: tool.seoMeta.title,
    description: tool.seoMeta.description,
    path: tool.seoMeta.canonicalPath,
    keywords: tool.seoMeta.keywords,
    indexable: isIndexableTool(tool),
    imageAlt: `${tool.name} on ${SITE_NAME}`,
  });
}

/** Safely serialize JSON-LD for an inline application/ld+json script. */
export function serializeJsonLd(value: JsonLdObject | readonly JsonLdObject[]): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\//g, "\\u002f")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildWebsiteJsonLd(): JsonLdObject {
  const url = canonicalUrl("/");
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${url}#website`,
    url,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    inLanguage: SITE_LANGUAGE,
  };
}

const applicationCategoryByCollection: Record<ToolCollection, string> = {
  "email-deliverability": "BusinessApplication",
  "network-dns": "DeveloperApplication",
  "text-content": "UtilitiesApplication",
  "developer-data": "DeveloperApplication",
  "files-documents": "UtilitiesApplication",
  "media-links": "UtilitiesApplication",
};

function processingFeature(execution: ToolExecutionMode): string {
  switch (execution) {
    case "on-device":
      return "Runs on-device in the browser";
    case "server":
      return "Uses a ToolHub server lookup";
    case "external-provider":
      return "Uses a disclosed external provider";
  }
}

export function buildSoftwareApplicationJsonLd(
  tool: ToolDescriptor,
): JsonLdObject {
  const url = canonicalUrl(tool.path);
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${url}#software-application`,
    url,
    name: tool.name,
    description: tool.seoMeta.description,
    applicationCategory: applicationCategoryByCollection[tool.collection],
    applicationSubCategory: collectionLabel(tool.collection),
    operatingSystem: "Any",
    browserRequirements: "Requires a modern web browser with JavaScript enabled.",
    isAccessibleForFree: true,
    datePublished: tool.releasedAt,
    dateModified: tool.reviewedAt,
    keywords: tool.seoMeta.keywords.join(", "),
    featureList: [
      ...tool.actions.map((action) => `${action} ${tool.inputTypes.join("/")}`),
      processingFeature(tool.processing.execution),
    ],
  };
}

/** Build breadcrumb schema only from the breadcrumb trail visible on the page. */
export function buildBreadcrumbJsonLd(
  visibleItems: readonly BreadcrumbItem[],
): JsonLdObject | undefined {
  const items = visibleItems.filter(({ name }) => name.trim().length > 0);
  if (items.length === 0) return undefined;

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  };
}

export function buildItemListJsonLd(
  visibleItems: readonly CollectionListItem[],
): JsonLdObject | undefined {
  const items = visibleItems.filter(({ name }) => name.trim().length > 0);
  if (items.length === 0) return undefined;

  return {
    "@type": "ItemList",
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: canonicalUrl(item.path),
      ...(item.description ? { description: item.description } : {}),
    })),
  };
}

/** Build CollectionPage/ItemList schema from the tools visibly rendered. */
export function buildCollectionJsonLd({
  name,
  description,
  path,
  items: visibleItems,
}: CollectionJsonLdInput): JsonLdObject | undefined {
  const itemList = buildItemListJsonLd(visibleItems);
  if (!itemList) return undefined;

  const url = canonicalUrl(path);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#collection`,
    url,
    name,
    description,
    mainEntity: itemList,
  };
}

/**
 * Build FAQ schema only from questions and answers that are also visible to the
 * user on the same page. Empty input intentionally produces no schema.
 */
export function buildFaqJsonLd(
  visibleItems: readonly FaqItem[],
): JsonLdObject | undefined {
  const items = visibleItems.filter(
    ({ question, answer }) => question.trim() && answer.trim(),
  );
  if (items.length === 0) return undefined;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: {
        "@type": "Answer",
        text: answer,
      },
    })),
  };
}
