import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { toolGuides } from "@/content/tool-guides";
import { buildFaqJsonLd } from "@/lib/seo";

const TOOL_PAGE_PATH = join(process.cwd(), "src/app/tools/[slug]/page.tsx");

describe("tool guide FAQ schema pairing", () => {
  it("builds an FAQPage with one Question per visible guide FAQ", () => {
    for (const [slug, guide] of Object.entries(toolGuides)) {
      const faqJsonLd = buildFaqJsonLd(guide.faqs);
      expect(faqJsonLd, `missing FAQ schema for ${slug}`).toBeDefined();
      expect(faqJsonLd).toMatchObject({ "@type": "FAQPage" });
      expect(faqJsonLd?.mainEntity).toHaveLength(guide.faqs.length);
    }
  });

  it("returns undefined for empty or whitespace-only FAQ input", () => {
    expect(buildFaqJsonLd([])).toBeUndefined();
    expect(
      buildFaqJsonLd([
        { question: "   ", answer: "Visible answer." },
        { question: "Visible question?", answer: " \t\n " },
      ]),
    ).toBeUndefined();
  });

  it("serializes exactly the questions visible in each guide", () => {
    for (const guide of Object.values(toolGuides)) {
      const faqJsonLd = buildFaqJsonLd(guide.faqs);
      expect(faqJsonLd).toBeDefined();
      const entities = (faqJsonLd?.mainEntity ?? []) as readonly { name: string }[];
      const questions = entities.map((entity) => entity.name);
      expect(questions).toEqual(guide.faqs.map((faq) => faq.question));
    }
  });

  it("renders the guide and pairs the page FAQ schema with guide.faqs", () => {
    const source = readFileSync(TOOL_PAGE_PATH, "utf8");

    expect(source).toContain("toolGuides");
    expect(source).toContain("buildFaqJsonLd");
    expect(source).toMatch(/buildFaqJsonLd\(guide\.faqs\)/);
  });
});
