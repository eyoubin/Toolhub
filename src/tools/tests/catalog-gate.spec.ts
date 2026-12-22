import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { toolGuides } from "@/content/tool-guides";
import { TOOL_SLUGS, type ToolDescriptor } from "@/lib/registry";
import { isIndexableTool } from "@/lib/seo";
import { toolRuntimeMap } from "@/tools/runtime";
import { tools } from "@/tools";

/**
 * Consolidated catalog ship gate. Covers the deltas not already asserted in
 * registry.spec, seo.spec, and runtime.spec. Everything is derived from the
 * catalog: no hard-coded tool counts, so concurrent catalog additions pass.
 */

const MAX_REVIEW_AGE_DAYS = 60;

const runtimePath = fileURLToPath(new URL("../runtime.tsx", import.meta.url));
const runtimeSource = readFileSync(runtimePath, "utf8");

describe("catalog ship gate", () => {
  it("keeps slugs unique and aligned with the canonical slug list", () => {
    const slugs = tools.map(({ slug }) => slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(slugs)).toEqual(new Set(TOOL_SLUGS));
  });

  it("resolves every relatedTools and nextSteps reference", () => {
    const slugs = new Set<string>(TOOL_SLUGS);

    for (const tool of tools as readonly ToolDescriptor[]) {
      for (const related of tool.relatedTools) {
        expect(slugs.has(related), `${tool.slug} -> ${related}`).toBe(true);
      }
      for (const step of tool.nextSteps ?? []) {
        expect(slugs.has(step.slug), `${tool.slug} -> ${step.slug}`).toBe(true);
      }
    }
  });

  it("requires non-empty, honestly worded limits for every tool", () => {
    for (const tool of tools) {
      expect(
        tool.limits.length,
        `${tool.slug} declares no limits`,
      ).toBeGreaterThan(0);
      for (const limit of tool.limits) {
        expect(limit.label.trim().length, `${tool.slug} limit label`).toBeGreaterThan(0);
        expect(limit.value.trim().length, `${tool.slug} limit value`).toBeGreaterThan(0);
      }
    }
  });

  it("keeps every review date fresh (60 days or less)", () => {
    const today = Date.now();

    for (const tool of tools) {
      const reviewed = Date.parse(`${tool.reviewedAt}T00:00:00Z`);
      expect(Number.isNaN(reviewed)).toBe(false);
      const ageDays = (today - reviewed) / 86_400_000;
      expect(
        ageDays,
        `${tool.slug} reviewedAt ${tool.reviewedAt} is stale`,
      ).toBeLessThanOrEqual(MAX_REVIEW_AGE_DAYS);
    }
  });

  it("has a guide entry with a visible FAQ set for every slug", () => {
    for (const slug of TOOL_SLUGS) {
      const guide = toolGuides[slug];
      expect(guide, `${slug} has no tool-guides entry`).toBeDefined();
      expect(
        guide.faqs.length,
        `${slug} guide has fewer than 4 FAQs`,
      ).toBeGreaterThanOrEqual(4);
      for (const faq of guide.faqs) {
        expect(faq.question.trim()).not.toBe("");
        expect(faq.answer.trim()).not.toBe("");
      }
    }
  });

  it("includes exactly the indexable tool paths in the sitemap", () => {
    const paths = sitemap().map(({ url }) => new URL(url).pathname);

    for (const tool of tools) {
      const occurrences = paths.filter((path) => path === tool.path).length;
      if (isIndexableTool(tool)) {
        expect(
          occurrences,
          `${tool.slug} path should appear exactly once in the sitemap`,
        ).toBe(1);
      } else {
        expect(
          occurrences,
          `${tool.slug} path should not appear in the sitemap`,
        ).toBe(0);
      }
    }
  });

  it("has a runtime loader entry for every slug", () => {
    for (const slug of TOOL_SLUGS) {
      expect(
        slug in toolRuntimeMap,
        `${slug} has no runtime.tsx loader entry`,
      ).toBe(true);

      // Source-level backstop: the slug must appear as an explicit key.
      const quotedKey = `"${slug}"`;
      const bareKey = `${slug}:`;
      expect(
        runtimeSource.includes(quotedKey) || runtimeSource.includes(bareKey),
        `${slug} key missing from runtime.tsx source`,
      ).toBe(true);
    }
  });
});