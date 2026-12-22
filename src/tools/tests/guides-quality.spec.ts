import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { collectionGuides } from "@/content/collection-guides";
import type { GuideStep } from "@/content/guide-types";
import { toolGuides } from "@/content/tool-guides";
import { TOOL_SLUGS, type ToolSlug } from "@/lib/registry";
import { buildFaqJsonLd } from "@/lib/seo";
import { tools } from "@/tools";

type GuideEntry = { slug: ToolSlug; guide: (typeof toolGuides)[ToolSlug] };

const guideEntries: readonly GuideEntry[] = (
  Object.keys(toolGuides) as ToolSlug[]
).map((slug) => ({ slug, guide: toolGuides[slug] }));

const collectionEntries = (
  Object.keys(collectionGuides) as (keyof typeof collectionGuides)[]
).map((id) => ({ id, guide: collectionGuides[id] }));

const trim = (value: string) => value.trim();

function stepTitle(step: GuideStep | string): string {
  return typeof step === "string" ? "" : trim(step.title);
}

function stepBody(step: GuideStep | string): string {
  return trim(typeof step === "string" ? step : step.body);
}

function duplicateGroups(
  pairs: readonly (readonly [string, string])[],
): Map<string, string[]> {
  const byValue = new Map<string, string[]>();
  for (const [key, value] of pairs) {
    const holders = byValue.get(value);
    if (holders) {
      holders.push(key);
    } else {
      byValue.set(value, [key]);
    }
  }
  for (const [value, holders] of byValue) {
    if (holders.length < 2) byValue.delete(value);
  }
  return byValue;
}

function expectNoDuplicates(
  pairs: readonly (readonly [string, string])[],
  label: string,
) {
  const duplicates = duplicateGroups(pairs);
  const summary = [...duplicates]
    .map(([value, holders]) => `${holders.join(" + ")}: ${value.slice(0, 80)}`)
    .join("\n");
  expect(duplicates.size, `duplicate ${label}:\n${summary}`).toBe(0);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/u)
    .filter((token) => token.length > 0);
}

function shingles(text: string): Set<string> {
  const tokens = tokenize(text);
  const result = new Set<string>();
  if (tokens.length === 0) return result;
  const window = Math.min(5, tokens.length);
  for (let i = 0; i + window <= tokens.length; i += 1) {
    result.add(tokens.slice(i, i + window).join(" "));
  }
  return result;
}

function shingleJaccard(a: string, b: string): number {
  const shinglesA = shingles(a);
  const shinglesB = shingles(b);
  if (shinglesA.size === 0 || shinglesB.size === 0) return 0;
  let intersection = 0;
  for (const shingle of shinglesA) {
    if (shinglesB.has(shingle)) intersection += 1;
  }
  const union = shinglesA.size + shinglesB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function worstPairSimilarity(
  texts: readonly (readonly [string, string])[],
): { pair: string; value: number } {
  let worst = { pair: "", value: -1 };
  for (let i = 0; i < texts.length; i += 1) {
    for (let j = i + 1; j < texts.length; j += 1) {
      const value = shingleJaccard(texts[i][1], texts[j][1]);
      if (value > worst.value) {
        worst = { pair: `${texts[i][0]} <-> ${texts[j][0]}`, value };
      }
    }
  }
  return worst;
}

const SIMILARITY_CEILING = 0.35;

describe("tool guide completeness", () => {
  it("defines exactly one guide per canonical slug with no extras or gaps", () => {
    expect(guideEntries).toHaveLength(68);
    expect(new Set(guideEntries.map(({ slug }) => slug))).toEqual(
      new Set<string>(TOOL_SLUGS),
    );
  });

  it("meets minimum collection sizes for every structural field", () => {
    for (const { slug, guide } of guideEntries) {
      expect(guide.benefits.length, slug).toBeGreaterThanOrEqual(3);
      expect(guide.steps.length, slug).toBeGreaterThanOrEqual(4);
      expect(guide.useCases.length, slug).toBeGreaterThanOrEqual(3);
      expect(guide.limitations.length, slug).toBeGreaterThanOrEqual(3);
      expect(guide.faqs.length, slug).toBeGreaterThanOrEqual(4);
    }
  });

  it("leaves no empty title, body, question, answer, or limitation", () => {
    for (const { slug, guide } of guideEntries) {
      expect(trim(guide.primaryIntent), slug).not.toBe("");
      expect(trim(guide.introduction), slug).not.toBe("");
      for (const benefit of guide.benefits) {
        expect(trim(benefit.title), slug).not.toBe("");
        expect(trim(benefit.body), slug).not.toBe("");
      }
      for (const step of guide.steps) {
        if (typeof step !== "string") {
          expect(trim(step.title), slug).not.toBe("");
        }
        expect(stepBody(step), slug).not.toBe("");
      }
      for (const useCase of guide.useCases) {
        expect(trim(useCase.title), slug).not.toBe("");
        expect(trim(useCase.body), slug).not.toBe("");
        if (useCase.audience !== undefined) {
          expect(trim(useCase.audience), slug).not.toBe("");
        }
      }
      for (const limitation of guide.limitations) {
        expect(trim(limitation), slug).not.toBe("");
      }
      for (const faq of guide.faqs) {
        expect(trim(faq.question), slug).not.toBe("");
        expect(trim(faq.answer), slug).not.toBe("");
      }
    }
  });

  it("fills every field of a declared example", () => {
    for (const { slug, guide } of guideEntries) {
      if (guide.example) {
        expect(trim(guide.example.input), slug).not.toBe("");
        expect(trim(guide.example.output), slug).not.toBe("");
        expect(trim(guide.example.explanation), slug).not.toBe("");
      }
    }
  });
});

describe("primaryIntent quality", () => {
  it("assigns a unique intent of at least 20 characters to every tool", () => {
    expect(guideEntries.map(({ guide }) => guide.primaryIntent)).toHaveLength(
      68,
    );
    expect(
      new Set(guideEntries.map(({ guide }) => trim(guide.primaryIntent))).size,
    ).toBe(68);
    for (const { slug, guide } of guideEntries) {
      expect(trim(guide.primaryIntent).length, slug).toBeGreaterThanOrEqual(20);
    }
  });

  it("never copies a tool's SEO keyword or description as the intent", () => {
    const keywords = new Set(
      tools.map((tool) => trim(tool.seoMeta.primaryKeyword).toLowerCase()),
    );
    const descriptions = new Set(
      tools.map((tool) => trim(tool.description).toLowerCase()),
    );
    for (const { slug, guide } of guideEntries) {
      const intent = trim(guide.primaryIntent).toLowerCase();
      expect(keywords.has(intent), slug).toBe(false);
      expect(descriptions.has(intent), slug).toBe(false);
    }
  });
});

describe("minimum guide depth", () => {
  it("keeps introductions at 200 characters or more", () => {
    for (const { slug, guide } of guideEntries) {
      expect(trim(guide.introduction).length, slug).toBeGreaterThanOrEqual(200);
    }
  });

  it("keeps FAQ answers at 60 characters or more", () => {
    for (const { slug, guide } of guideEntries) {
      for (const faq of guide.faqs) {
        expect(trim(faq.answer).length, `${slug} / ${faq.question}`).toBeGreaterThanOrEqual(60);
      }
    }
  });

  it("keeps benefit, step, and use-case bodies at 30 characters or more", () => {
    for (const { slug, guide } of guideEntries) {
      for (const benefit of guide.benefits) {
        expect(trim(benefit.body).length, `${slug} / ${benefit.title}`).toBeGreaterThanOrEqual(30);
      }
      for (const step of guide.steps) {
        expect(stepBody(step).length, `${slug} / ${stepTitle(step)}`).toBeGreaterThanOrEqual(30);
      }
      for (const useCase of guide.useCases) {
        expect(trim(useCase.body).length, `${slug} / ${useCase.title}`).toBeGreaterThanOrEqual(30);
      }
    }
  });

  it("keeps limitations at 20 characters or more", () => {
    for (const { slug, guide } of guideEntries) {
      for (const limitation of guide.limitations) {
        expect(trim(limitation).length, slug).toBeGreaterThanOrEqual(20);
      }
    }
  });
});

describe("no duplication across tools", () => {
  it("reuses no introduction, benefit title, or step title across guides", () => {
    expectNoDuplicates(
      guideEntries.map(
        ({ slug, guide }) => [slug, trim(guide.introduction)] as const,
      ),
      "introductions",
    );
    expectNoDuplicates(
      guideEntries.flatMap(({ slug, guide }) =>
        guide.benefits.map(
          (benefit) => [slug, trim(benefit.title)] as const,
        ),
      ),
      "benefit titles",
    );
    expectNoDuplicates(
      guideEntries.flatMap(({ slug, guide }) =>
        guide.steps
          .filter((step): step is GuideStep => typeof step !== "string")
          .map((step) => [slug, trim(step.title)] as const),
      ),
      "step titles",
    );
  });

  it("reuses no FAQ question, FAQ answer, or limitation across guides", () => {
    expectNoDuplicates(
      guideEntries.flatMap(({ slug, guide }) =>
        guide.faqs.map((faq) => [slug, trim(faq.question)] as const),
      ),
      "FAQ questions",
    );
    expectNoDuplicates(
      guideEntries.flatMap(({ slug, guide }) =>
        guide.faqs.map((faq) => [slug, trim(faq.answer)] as const),
      ),
      "FAQ answers",
    );
    expectNoDuplicates(
      guideEntries.flatMap(({ slug, guide }) =>
        guide.limitations.map((limitation) => [slug, trim(limitation)] as const),
      ),
      "limitations",
    );
  });

  it("keeps collection introductions, audiences, and FAQs unique", () => {
    expectNoDuplicates(
      collectionEntries.map(
        ({ id, guide }) => [id, trim(guide.introduction)] as const,
      ),
      "collection introductions",
    );
    expectNoDuplicates(
      collectionEntries.map(
        ({ id, guide }) => [id, trim(guide.audience)] as const,
      ),
      "collection audiences",
    );
    expectNoDuplicates(
      collectionEntries.flatMap(({ id, guide }) =>
        guide.faqs.map((faq) => [id, trim(faq.question)] as const),
      ),
      "collection FAQ questions",
    );
    expectNoDuplicates(
      collectionEntries.flatMap(({ id, guide }) =>
        guide.faqs.map((faq) => [id, trim(faq.answer)] as const),
      ),
      "collection FAQ answers",
    );
  });

  it("never repeats a tool FAQ question or answer in a collection guide", () => {
    const toolQuestions = new Set(
      guideEntries.flatMap(({ guide }) =>
        guide.faqs.map((faq) => trim(faq.question)),
      ),
    );
    const toolAnswers = new Set(
      guideEntries.flatMap(({ guide }) =>
        guide.faqs.map((faq) => trim(faq.answer)),
      ),
    );
    for (const { id, guide } of collectionEntries) {
      for (const faq of guide.faqs) {
        expect(toolQuestions.has(trim(faq.question)), id).toBe(false);
        expect(toolAnswers.has(trim(faq.answer)), id).toBe(false);
      }
    }
  });
});

describe("shingle similarity ceiling", () => {
  it("keeps tool introductions below the similarity ceiling", () => {
    const worst = worstPairSimilarity(
      guideEntries.map(
        ({ slug, guide }) => [slug, guide.introduction] as const,
      ),
    );
    expect(
      worst.value,
      `worst introduction pair: ${worst.pair}`,
    ).toBeLessThan(SIMILARITY_CEILING);
  });

  it("keeps FAQ answers below the similarity ceiling", () => {
    const answers = guideEntries.flatMap(({ slug, guide }) =>
      guide.faqs.map(
        (faq, index) => [`${slug}#${index + 1}`, faq.answer] as const,
      ),
    );
    const worst = worstPairSimilarity(answers);
    expect(worst.value, `worst FAQ answer pair: ${worst.pair}`).toBeLessThan(
      SIMILARITY_CEILING,
    );
  });

  it("keeps collection introductions below the similarity ceiling", () => {
    const worst = worstPairSimilarity(
      collectionEntries.map(
        ({ id, guide }) => [id, guide.introduction] as const,
      ),
    );
    expect(
      worst.value,
      `worst collection introduction pair: ${worst.pair}`,
    ).toBeLessThan(SIMILARITY_CEILING);
  });
});

describe("metadata/runtime boundary", () => {
  const contentFiles = [
    "guide-types.ts",
    "collection-guides.ts",
    "tool-guides.ts",
    "tool-guides/email-deliverability.ts",
    "tool-guides/network-dns.ts",
    "tool-guides/text-content.ts",
    "tool-guides/developer-data.ts",
    "tool-guides/media-links.ts",
  ];

  const FORBIDDEN_SPECIFIERS = [
    /^@\/tools\/runtime$/,
    /^next\/dynamic$/,
    /^@\/components(?:\/|$)/,
    /tools\/[^"'/]+\/components/,
  ];

  function importSpecifiers(source: string): string[] {
    const statement = /^\s*(?:import|export)\b[^'"`]*["']([^"']+)["']/gmu;
    const specifiers: string[] = [];
    for (const match of source.matchAll(statement)) {
      const specifier = match[1];
      if (specifier !== undefined) specifiers.push(specifier);
    }
    return specifiers;
  }

  it("imports no runtime or component modules from any content file", async () => {
    for (const file of contentFiles) {
      const absolutePath = fileURLToPath(
        new URL(`../../../src/content/${file}`, import.meta.url),
      );
      const source = await readFile(absolutePath, "utf8");
      for (const specifier of importSpecifiers(source)) {
        for (const forbidden of FORBIDDEN_SPECIFIERS) {
          expect(
            forbidden.test(specifier),
            `${file} imports forbidden module: ${specifier}`,
          ).toBe(false);
        }
      }
    }
  });
});

describe("FAQ-schema feed integrity", () => {
  it("builds a FAQPage schema matching every guide's FAQ list", () => {
    for (const { slug, guide } of guideEntries) {
      const schema = buildFaqJsonLd(guide.faqs);
      expect(schema, slug).toBeDefined();
      expect(schema?.["@type"]).toBe("FAQPage");
      expect(Array.isArray(schema?.mainEntity)).toBe(true);
      expect(
        (schema?.mainEntity as readonly unknown[]).length,
        slug,
      ).toBe(guide.faqs.length);
    }
  });

  it("emits no schema for an empty FAQ list", () => {
    expect(buildFaqJsonLd([])).toBeUndefined();
  });
});
