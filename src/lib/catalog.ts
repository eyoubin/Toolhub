import type { ToolCollection, ToolDescriptor, ToolExecutionMode } from "@/lib/registry";
import { tools } from "@/tools";

export const FEATURED_TOOL_SLUGS = [
  "spam-trigger-checker",
  "email-dns-analyzer",
  "ip-range-lookup",
  "html-viewer",
  "json-formatter",
  "latin-cyrillic-converter",
] as const;

export const POPULAR_TOOL_SLUGS = [
  "json-formatter",
  "regex-tester",
  "dns-lookup",
  "subnet-calculator",
  "csv-json",
  "hash-generator",
] as const;

export function toolsForCollection(collection: ToolCollection): ToolDescriptor[] {
  return tools.filter((tool) => tool.collection === collection);
}

export function toolsForExecution(mode: ToolExecutionMode): ToolDescriptor[] {
  return tools.filter((tool) => tool.processing.execution === mode);
}

export function toolsBySlug(slugs: readonly string[]): ToolDescriptor[] {
  const wanted = new Map(slugs.map((slug, index) => [slug, index]));
  return tools
    .filter((tool) => wanted.has(tool.slug))
    .sort(
      (left, right) =>
        (wanted.get(left.slug) ?? Number.MAX_SAFE_INTEGER) -
        (wanted.get(right.slug) ?? Number.MAX_SAFE_INTEGER),
    );
}

export function relatedTools(tool: ToolDescriptor): ToolDescriptor[] {
  return toolsBySlug(tool.relatedTools);
}
