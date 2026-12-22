import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { collectionGuides } from "@/content/collection-guides";
import { toolGuides } from "@/content/tool-guides";
import { TOOL_COLLECTIONS } from "@/lib/registry";
import { buildFaqJsonLd, type FaqItem } from "@/lib/seo";

const COLLECTION_PAGE_PATH = join(
  process.cwd(),
  "src/app/collections/[slug]/page.tsx",
);

const BOILERPLATE_SENTENCES = [
  "Tools are grouped by the operational job they solve, not by the implementation technology behind them.",
  "Each workspace carries a processing badge and a detailed data-use statement before networked actions run.",
  "Related tools on every workspace make it easier to move through a complete workflow without returning to a flat index.",
] as const;

describe("collection guide FAQ schema pairing", () => {
  it("builds an FAQPage with exactly three non-empty questions per collection", () => {
    for (const collection of TOOL_COLLECTIONS) {
      const guide = collectionGuides[collection.id];
      expect(guide.faqs, `FAQ count for ${collection.id}`).toHaveLength(3);
      for (const faq of guide.faqs) {
        expect(faq.question.trim()).not.toBe("");
        expect(faq.answer.trim()).not.toBe("");
      }

      const faqJsonLd = buildFaqJsonLd(guide.faqs);
      expect(faqJsonLd, `missing FAQ schema for ${collection.id}`).toBeDefined();
      expect(faqJsonLd).toMatchObject({ "@type": "FAQPage" });
      expect(faqJsonLd?.mainEntity).toHaveLength(3);
    }
  });

  it("serializes exactly the questions and answers visible in each guide", () => {
    for (const [id, guide] of Object.entries(collectionGuides)) {
      const faqJsonLd = buildFaqJsonLd(guide.faqs);
      expect(faqJsonLd, `missing FAQ schema for ${id}`).toBeDefined();

      const entities = (faqJsonLd?.mainEntity ?? []) as {
        name: string;
        acceptedAnswer: { text: string };
      }[];
      expect(entities.map(({ name }) => name)).toEqual(
        guide.faqs.map(({ question }) => question),
      );
      expect(entities.map(({ acceptedAnswer }) => acceptedAnswer.text)).toEqual(
        guide.faqs.map(({ answer }) => answer),
      );
    }
  });

  it("keeps collection FAQ text globally unique across collections and tool guides", () => {
    const seen = new Set<string>();
    const register = (kind: string, faq: FaqItem) => {
      for (const text of [faq.question, faq.answer]) {
        const key = text.trim().toLowerCase();
        expect(seen.has(key), `duplicate ${kind} FAQ text: ${key}`).toBe(false);
        seen.add(key);
      }
    };

    for (const [id, guide] of Object.entries(collectionGuides)) {
      for (const faq of guide.faqs) register(`collection ${id}`, faq);
    }
    for (const [slug, guide] of Object.entries(toolGuides)) {
      for (const faq of guide.faqs) register(`tool ${slug}`, faq);
    }
  });

  it("gives every collection distinct introductions and audiences", () => {
    const introductions = Object.values(collectionGuides).map(
      ({ introduction }) => introduction,
    );
    const audiences = Object.values(collectionGuides).map(
      ({ audience }) => audience,
    );

    expect(new Set(introductions).size).toBe(introductions.length);
    expect(new Set(audiences).size).toBe(audiences.length);
  });

  it("renders the guide in the page and drops the shared boilerplate", () => {
    const source = readFileSync(COLLECTION_PAGE_PATH, "utf8");

    expect(source).toContain("collectionGuides");
    expect(source).toContain("buildFaqJsonLd");
    expect(source).toMatch(/buildFaqJsonLd\(guide\.faqs\)/);
    for (const sentence of BOILERPLATE_SENTENCES) {
      expect(source).not.toContain(sentence);
    }
  });
});