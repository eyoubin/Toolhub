import type { MetadataRoute } from "next";
import { TOOL_COLLECTIONS } from "@/lib/registry";
import { canonicalUrl, isIndexableTool, type SitePath } from "@/lib/seo";
import { tools } from "@/tools";

export const STATIC_SITEMAP_PATHS = [
  "/",
  "/tools",
  "/privacy",
  "/acceptable-use",
  "/accessibility",
  "/about",
] as const satisfies readonly SitePath[];

function latestReviewDate(
  candidates: readonly { reviewedAt: string }[],
): string | undefined {
  return candidates.reduce<string | undefined>(
    (latest, { reviewedAt }) =>
      !latest || reviewedAt > latest ? reviewedAt : latest,
    undefined,
  );
}

export default function sitemap(): MetadataRoute.Sitemap {
  const indexableTools = tools.filter(isIndexableTool);
  const catalogLastModified = latestReviewDate(indexableTools);

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: canonicalUrl("/"),
      lastModified: catalogLastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: canonicalUrl("/tools"),
      lastModified: catalogLastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: canonicalUrl("/privacy"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: canonicalUrl("/acceptable-use"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: canonicalUrl("/accessibility"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: canonicalUrl("/about"),
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  const toolEntries: MetadataRoute.Sitemap = indexableTools.map((tool) => ({
    url: canonicalUrl(tool.path),
    lastModified: tool.reviewedAt,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const collectionEntries: MetadataRoute.Sitemap = TOOL_COLLECTIONS.map(
    (collection) => {
      const collectionTools = indexableTools.filter(
        (tool) => tool.collection === collection.id,
      );
      return {
        url: canonicalUrl(`/collections/${collection.id}`),
        lastModified: latestReviewDate(collectionTools),
        changeFrequency: "weekly",
        priority: 0.7,
      };
    },
  );

  return [...staticEntries, ...toolEntries, ...collectionEntries];
}
