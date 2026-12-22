import { describe, expect, it } from "vitest";
import {
  TOOL_ACTIONS,
  TOOL_CAPABILITIES,
  TOOL_COLLECTIONS,
  TOOL_DATA_TYPES,
  TOOL_SLUGS,
  TOOL_TOPICS,
  type ToolDescriptor,
  type ToolExecutionMode,
} from "@/lib/registry";
import { tools } from "@/tools";

const API_SLUGS = new Set([
  "html-translate",
  "ip-range-lookup",
  "goodwords",
  "rdns-checker",
  "sender-score",
  "port-checker",
  "email-dns-analyzer",
  "dns-lookup",
]);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const collectionIds = new Set(TOOL_COLLECTIONS.map(({ id }) => id));
const actionIds = new Set<string>(TOOL_ACTIONS);
const topicIds = new Set<string>(TOOL_TOPICS);
const dataTypeIds = new Set<string>(TOOL_DATA_TYPES);
const capabilityIds = new Set<string>(TOOL_CAPABILITIES);

function expectUnique(values: readonly string[]) {
  expect(new Set(values).size).toBe(values.length);
}

describe("tool catalog integrity", () => {
  it("contains exactly one descriptor for every canonical slug", () => {
    expect(tools).toHaveLength(68);
    expectUnique(tools.map(({ slug }) => slug));
    expect(new Set(tools.map(({ slug }) => slug))).toEqual(new Set(TOOL_SLUGS));
  });

  it("uses canonical paths and valid taxonomy values", () => {
    for (const tool of tools) {
      expect(tool.path).toBe(`/tools/${tool.slug}`);
      expect(tool.seoMeta.canonicalPath).toBe(tool.path);
      expect(collectionIds.has(tool.collection)).toBe(true);
      expect(tool.tags.length).toBeGreaterThan(0);
      expect(tool.actions.length).toBeGreaterThan(0);
      expect(tool.topics.length).toBeGreaterThan(0);
      expect(tool.inputTypes.length).toBeGreaterThan(0);
      expect(tool.outputTypes.length).toBeGreaterThan(0);
      expect(tool.actions.every((value) => actionIds.has(value))).toBe(true);
      expect(tool.topics.every((value) => topicIds.has(value))).toBe(true);
      expect(tool.inputTypes.every((value) => dataTypeIds.has(value))).toBe(true);
      expect(tool.outputTypes.every((value) => dataTypeIds.has(value))).toBe(true);
      expect(tool.capabilities.every((value) => capabilityIds.has(value))).toBe(
        true,
      );
    }
  });

  it("has complete, internally consistent processing disclosures", () => {
    const executionModes = new Set<ToolExecutionMode>();

    for (const tool of tools) {
      const { processing } = tool;
      executionModes.add(processing.execution);
      expect(processing.summary.trim()).not.toBe("");
      expect(processing.retention.details.trim()).not.toBe("");

      if (processing.execution === "on-device") {
        expect(processing.dataSent).toEqual([]);
        expect(processing.providers).toEqual([]);
        expect(processing.retention.app).toBe("none");
        expect(processing.retention.providerControlled).toBe(false);
      } else {
        expect(processing.dataSent.length).toBeGreaterThan(0);
        expect(processing.retention.app).not.toBe("none");
      }

      if (processing.execution === "server") {
        expect(processing.providers).toEqual([]);
        expect(processing.retention.providerControlled).toBe(false);
      }

      if (processing.execution === "external-provider") {
        expect(processing.providers.length).toBeGreaterThan(0);
        expect(processing.retention.providerControlled).toBe(true);
        for (const provider of processing.providers) {
          expect(provider.name.trim()).not.toBe("");
          expect(provider.role.trim()).not.toBe("");
        }
      }
    }

    expect(executionModes).toEqual(
      new Set<ToolExecutionMode>([
        "on-device",
        "server",
        "external-provider",
      ]),
    );
  });

  it("keeps API handlers aligned with execution metadata", () => {
    const catalogApiSlugs = tools
      .filter(({ processing }) => processing.execution !== "on-device")
      .map(({ slug }) => slug);

    expect(new Set(catalogApiSlugs)).toEqual(API_SLUGS);
  });

  it("resolves related tools without self-links or duplicates", () => {
    const slugs = new Set<string>(TOOL_SLUGS);

    for (const tool of tools) {
      expect(tool.relatedTools.length).toBeGreaterThan(0);
      expectUnique(tool.relatedTools);
      expect(tool.relatedTools).not.toContain(tool.slug);
      expect(tool.relatedTools.every((slug) => slugs.has(slug))).toBe(true);
    }
  });

  it("validates optional nextSteps entries", () => {
    const slugs = new Set<string>(TOOL_SLUGS);

    for (const tool of tools as readonly ToolDescriptor[]) {
      if (!tool.nextSteps) continue;
      expect(tool.nextSteps.length).toBeGreaterThan(0);
      expectUnique(tool.nextSteps.map(({ slug }) => slug));
      expect(
        tool.nextSteps.some(({ slug }) => slug === tool.slug),
      ).toBe(false);
      for (const step of tool.nextSteps) {
        expect(slugs.has(step.slug)).toBe(true);
        expect(step.label.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("uses valid release/review dates in chronological order", () => {
    for (const tool of tools) {
      expect(tool.releasedAt).toMatch(ISO_DATE);
      expect(tool.reviewedAt).toMatch(ISO_DATE);
      expect(Number.isNaN(Date.parse(`${tool.releasedAt}T00:00:00Z`))).toBe(false);
      expect(Number.isNaN(Date.parse(`${tool.reviewedAt}T00:00:00Z`))).toBe(false);
      expect(tool.reviewedAt >= tool.releasedAt).toBe(true);
    }
  });

  it("assigns unique SEO ownership", () => {
    expectUnique(tools.map(({ seoMeta }) => seoMeta.title.toLowerCase()));
    expectUnique(tools.map(({ seoMeta }) => seoMeta.description.toLowerCase()));
    expectUnique(tools.map(({ seoMeta }) => seoMeta.primaryKeyword.toLowerCase()));
    expectUnique(tools.map(({ seoMeta }) => seoMeta.canonicalPath));

    for (const tool of tools) {
      expect(tool.seoMeta.keywords.length).toBeGreaterThan(0);
      expect(
        tool.seoMeta.keywords.map((keyword) => keyword.toLowerCase()),
      ).toContain(tool.seoMeta.primaryKeyword.toLowerCase());
      expect(tool.seoMeta.title.trim()).not.toBe("");
      expect(tool.seoMeta.description.trim()).not.toBe("");
    }
  });

  it("only indexes stable tools", () => {
    for (const tool of tools) {
      if (tool.seoMeta.indexable) {
        expect(tool.status.state).toBe("stable");
      }
    }
  });
});

describe("browser-storage disclosures", () => {
  it("declares storage only for on-device tools with no data sent", () => {
    for (const tool of tools as readonly ToolDescriptor[]) {
      if (!tool.storage) continue;
      expect(tool.storage.scope).toBe("browser-local");
      expect(tool.processing.execution).toBe("on-device");
      expect(tool.processing.dataSent).toEqual([]);
      expect(tool.processing.retention.app).toBe("none");
      expect(tool.processing.retention.providerControlled).toBe(false);
    }
  });

  it("keeps storage labels non-empty and unique with honest details", () => {
    const labels = new Set<string>();

    for (const tool of tools as readonly ToolDescriptor[]) {
      if (!tool.storage) continue;
      const { label, detail } = tool.storage;
      expect(label.trim().length).toBeGreaterThan(0);
      expect(detail.trim().length).toBeGreaterThan(0);
      expect(labels.has(label)).toBe(false);
      labels.add(label);
    }
  });
});
