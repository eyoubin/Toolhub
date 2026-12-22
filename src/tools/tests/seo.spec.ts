import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap, { STATIC_SITEMAP_PATHS } from "@/app/sitemap";
import { TOOL_COLLECTIONS } from "@/lib/registry";
import {
  buildBreadcrumbJsonLd,
  buildCollectionJsonLd,
  buildFaqJsonLd,
  buildSoftwareApplicationJsonLd,
  buildWebsiteJsonLd,
  canonicalUrl,
  createSeoMetadata,
  createToolMetadata,
  isIndexableTool,
  serializeJsonLd,
} from "@/lib/seo";
import { absoluteUrl, getSiteUrl } from "@/lib/site";
import { tools } from "@/tools";

const ENV_KEYS = [
  "NODE_ENV",
  "SITE_URL",
  "NEXT_PUBLIC_SITE_URL",
  "VERCEL_PROJECT_PRODUCTION_URL",
  "VERCEL_URL",
] as const;

function setNodeEnv(value: string) {
  vi.stubEnv("NODE_ENV", value);
}

beforeEach(() => {
  for (const key of ENV_KEYS) vi.stubEnv(key, "");
  setNodeEnv("test");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("site URL and complete metadata", () => {
  it("normalizes a configured site URL and canonical paths", () => {
    vi.stubEnv("SITE_URL", "https://tools.example.com///");

    expect(getSiteUrl().toString()).toBe("https://tools.example.com/");
    expect(absoluteUrl("/about")).toBe("https://tools.example.com/about");
    expect(canonicalUrl("/tools/")).toBe("https://tools.example.com/tools");
  });

  it("falls back safely outside production", () => {
    expect(getSiteUrl().toString()).toBe("http://localhost:3211/");
    expect(canonicalUrl("/")).toBe("http://localhost:3211/");
  });

  it("rejects an absent or unsafe production URL", () => {
    setNodeEnv("production");
    expect(() => getSiteUrl()).toThrow(/SITE_URL/);

    vi.stubEnv("SITE_URL", "http://localhost:3211");
    expect(() => getSiteUrl()).toThrow(/SITE_URL/);

    vi.stubEnv("SITE_URL", "http://tools.example.com");
    expect(() => getSiteUrl()).toThrow(/SITE_URL/);

    vi.stubEnv("SITE_URL", "https://tools.example.com/unexpected-path");
    expect(() => getSiteUrl()).toThrow(/SITE_URL/);
  });

  it("rejects off-site canonical input", () => {
    expect(() => canonicalUrl("//attacker.example" as `/${string}`)).toThrow(
      /site-relative/,
    );
    expect(() =>
      canonicalUrl("/\\/attacker.example" as `/${string}`),
    ).toThrow(/stay on/);
  });

  it("builds canonical, Open Graph, Twitter, and robots metadata", () => {
    vi.stubEnv("SITE_URL", "https://tools.example.com");
    const metadata = createSeoMetadata({
      title: "Example Tool",
      description: "An example tool description.",
      path: "/tools/example" as `/${string}`,
      keywords: ["example tool"],
      indexable: false,
    });

    expect(metadata.alternates?.canonical).toBe(
      "https://tools.example.com/tools/example",
    );
    expect(metadata.openGraph).toMatchObject({
      title: "Example Tool",
      description: "An example tool description.",
      url: "https://tools.example.com/tools/example",
      type: "website",
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Example Tool",
      description: "An example tool description.",
    });
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
  });
});

describe("sitemap and robots", () => {
  it("includes every required route exactly once", () => {
    vi.stubEnv("SITE_URL", "https://tools.example.com");
    const entries = sitemap();
    const paths = entries.map(({ url }) => new URL(url).pathname);

    expect(new Set(paths).size).toBe(paths.length);
    for (const path of STATIC_SITEMAP_PATHS) expect(paths).toContain(path);
    for (const collection of TOOL_COLLECTIONS) {
      expect(paths).toContain(`/collections/${collection.id}`);
    }
    for (const tool of tools.filter(isIndexableTool)) {
      expect(paths).toContain(tool.path);
    }
  });

  it("excludes APIs and all nonindexable or non-stable tools", () => {
    vi.stubEnv("SITE_URL", "https://tools.example.com");
    const paths = sitemap().map(({ url }) => new URL(url).pathname);

    expect(paths.some((path) => path.startsWith("/api"))).toBe(false);
    for (const tool of tools.filter((tool) => !isIndexableTool(tool))) {
      expect(paths).not.toContain(tool.path);
    }
  });

  it("disallows APIs and advertises the canonical sitemap", () => {
    vi.stubEnv("SITE_URL", "https://tools.example.com");
    const result = robots();
    const rules = Array.isArray(result.rules) ? result.rules[0] : result.rules;

    expect(rules.allow).toBe("/");
    expect(rules.disallow).toEqual(expect.arrayContaining(["/api", "/api/"]));
    expect(result.sitemap).toBe("https://tools.example.com/sitemap.xml");
  });
});

describe("structured data", () => {
  it("escapes script-breaking JSON-LD characters without changing data", () => {
    const malicious = "</script><script>alert('xss')</script>&\u2028\u2029";
    const serialized = serializeJsonLd({ value: malicious });

    expect(serialized).not.toContain("<");
    expect(serialized).not.toContain(">");
    expect(serialized).not.toContain("&");
    expect(serialized.toLowerCase()).not.toContain("</script");
    expect(serialized).toContain("\\u003c\\u002fscript\\u003e");
    expect(JSON.parse(serialized)).toEqual({ value: malicious });
  });

  it("builds WebSite and SoftwareApplication schema with canonical URLs", () => {
    vi.stubEnv("SITE_URL", "https://tools.example.com");
    const tool = tools.find(isIndexableTool);
    expect(tool).toBeDefined();
    if (!tool) return;

    expect(buildWebsiteJsonLd()).toMatchObject({
      "@type": "WebSite",
      url: "https://tools.example.com/",
    });
    expect(buildSoftwareApplicationJsonLd(tool)).toMatchObject({
      "@type": "SoftwareApplication",
      url: `https://tools.example.com${tool.path}`,
      name: tool.name,
      isAccessibleForFree: true,
    });
  });

  it("builds breadcrumbs, collections, and FAQs only from visible data", () => {
    vi.stubEnv("SITE_URL", "https://tools.example.com");

    expect(buildBreadcrumbJsonLd([])).toBeUndefined();
    expect(
      buildBreadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Tools", path: "/tools" },
      ]),
    ).toMatchObject({ "@type": "BreadcrumbList" });

    expect(
      buildCollectionJsonLd({
        name: "Developer tools",
        description: "Visible developer utilities.",
        path: "/collections/developer-data",
        items: [],
      }),
    ).toBeUndefined();
    expect(
      buildCollectionJsonLd({
        name: "Developer tools",
        description: "Visible developer utilities.",
        path: "/collections/developer-data",
        items: [
          {
            name: "JSON Formatter",
            path: "/tools/json-formatter",
            description: "Format JSON.",
          },
        ],
      }),
    ).toMatchObject({
      "@type": "CollectionPage",
      mainEntity: { "@type": "ItemList", numberOfItems: 1 },
    });

    expect(buildFaqJsonLd([])).toBeUndefined();
    expect(
      buildFaqJsonLd([
        { question: "Is it visible?", answer: "Yes, on this page." },
      ]),
    ).toMatchObject({ "@type": "FAQPage" });
  });
});

describe("PSEO catalog invariants", () => {
  it("indexes only stable tools", () => {
    for (const tool of tools) {
      expect(isIndexableTool(tool)).toBe(
        tool.status.state === "stable" && tool.seoMeta.indexable,
      );
      if (isIndexableTool(tool)) expect(tool.status.state).toBe("stable");
    }
  });

  it("has no duplicate indexable canonicals, titles, descriptions, or primary keywords", () => {
    const indexable = tools.filter(isIndexableTool);
    const fields = [
      indexable.map((tool) => canonicalUrl(tool.seoMeta.canonicalPath)),
      indexable.map((tool) => tool.seoMeta.title.toLowerCase()),
      indexable.map((tool) => tool.seoMeta.description.toLowerCase()),
      indexable.map((tool) => tool.seoMeta.primaryKeyword.toLowerCase()),
    ];

    for (const values of fields) {
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it("sets noindex metadata for every catalog entry that is not indexable", () => {
    for (const tool of tools) {
      const metadata = createToolMetadata(tool);
      const robots = metadata.robots;
      expect(typeof robots).toBe("object");
      if (typeof robots !== "object" || !robots) continue;
      expect(robots.index).toBe(isIndexableTool(tool));
      expect(robots.follow).toBe(isIndexableTool(tool));
    }
  });
});
