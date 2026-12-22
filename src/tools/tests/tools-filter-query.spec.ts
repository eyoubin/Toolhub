import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sitemap, { STATIC_SITEMAP_PATHS } from "@/app/sitemap";
import { TOOL_COLLECTIONS } from "@/lib/registry";
import { canonicalUrl, createSeoMetadata, isIndexableTool } from "@/lib/seo";
import { tools } from "@/tools";

const ENV_KEYS = [
  "NODE_ENV",
  "SITE_URL",
  "NEXT_PUBLIC_SITE_URL",
  "VERCEL_PROJECT_PRODUCTION_URL",
  "VERCEL_URL",
] as const;

const srcRoot = fileURLToPath(new URL("../../", import.meta.url));
const readSource = (relative: string) =>
  readFileSync(join(srcRoot, relative), "utf8");

beforeEach(() => {
  for (const key of ENV_KEYS) vi.stubEnv(key, "");
  vi.stubEnv("NODE_ENV", "test");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("/tools filter query params", () => {
  it("keeps one canonical for /tools even when query strings exist", () => {
    vi.stubEnv("SITE_URL", "https://tools.example.com");

    const bare = canonicalUrl("/tools");
    const withQuery = canonicalUrl("/tools?q=dns&collection=network-dns" as `/${string}`);

    expect(bare).toBe("https://tools.example.com/tools");
    expect(withQuery).toBe(bare);
    expect(withQuery).not.toContain("?");
  });

  it("derives the /tools page canonical from the bare path only", () => {
    vi.stubEnv("SITE_URL", "https://tools.example.com");

    const metadata = createSeoMetadata({
      title: "All professional tools",
      description: "Browse the ToolHub workspace index.",
      path: "/tools",
    });

    expect(metadata.alternates?.canonical).toBe(canonicalUrl("/tools"));
    expect(metadata.alternates?.canonical).toBe(
      "https://tools.example.com/tools",
    );
    expect(metadata.alternates?.canonical).not.toContain("?");
    expect(metadata.openGraph?.url).toBe(canonicalUrl("/tools"));
  });

it("emits a sitemap with exactly 76 query-free URLs", () => {
    vi.stubEnv("SITE_URL", "https://tools.example.com");
    const entries = sitemap();

    expect(STATIC_SITEMAP_PATHS).toHaveLength(6);
    expect(tools.filter(isIndexableTool)).toHaveLength(64);
    expect(TOOL_COLLECTIONS).toHaveLength(6);
    expect(entries).toHaveLength(76);

    for (const { url } of entries) {
      expect(url).not.toContain("?");
      expect(url).not.toContain("#");
    }
    expect(entries.map(({ url }) => url)).toContain(canonicalUrl("/tools"));
  });

  it("wires shareable filter state via replaceState and URL hydration", () => {
    const source = readSource("components/catalog/tool-directory.tsx");

    expect(source).toMatch(/history\.replaceState/);
    expect(source).toMatch(/window\.location\.search/);
    expect(source).toMatch(/["']q["']/);
    expect(source).toMatch(/["']collection["']/);
    expect(source).toMatch(/["']execution["']/);
  });

  it("keeps page.tsx metadata shape unchanged and free of router state", () => {
    const source = readSource("app/tools/page.tsx");

    expect(source).toMatch(/createSeoMetadata\(\{/);
    expect(source).toMatch(/path:\s*"\/tools"/);
    expect(source).not.toMatch(/useSearchParams|searchParams/);
  });
});
