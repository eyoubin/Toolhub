/**
 * gen:tool — scaffold the file skeleton for a new ToolHub workspace.
 *
 * Usage: npm run gen:tool <slug>
 *
 * Zero-dependency Node script (Node 24 runs TypeScript via native type
 * stripping). Creates src/tools/<slug>/ with a manifest stub, a client
 * component placeholder, and a test skeleton, then prints the remaining
 * manual checklist. Refuses to overwrite existing slugs or files.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const toolsDir = join(projectRoot, "src", "tools");

const SLUG_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)+$/;
const MIN_SEGMENTS = 2;

const fail = (message: string): never => {
  console.error(`gen:tool: ${message}`);
  process.exit(1);
};

const slug = process.argv[2];
if (!slug) fail("usage: npm run gen:tool <slug> (kebab-case, e.g. yaml-json-converter)");
if (!SLUG_PATTERN.test(slug)) {
  fail(
    `"${slug}" is not kebab-case (lowercase letters/digits, at least ${MIN_SEGMENTS} hyphen-separated segments, e.g. "bounce-dsn-parser")`,
  );
}

const toolDir = join(toolsDir, slug);
const componentDir = join(toolDir, "components");
const testsDir = join(toolDir, "tests");
const componentFile = join(componentDir, `${slug}-tool.tsx`);
const manifestFile = join(toolDir, "manifest.ts");
const testFile = join(testsDir, `${slug}.spec.ts`);

for (const [label, path] of [
  ["tool directory", toolDir],
  ["manifest", manifestFile],
  ["component", componentFile],
  ["test", testFile],
] as const) {
  if (existsSync(path)) fail(`refusing to overwrite existing ${label}: ${path}`);
}

const pascalCase = slug
  .split("-")
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join("");
const constName = `${slug.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase())}Manifest`;

mkdirSync(componentDir, { recursive: true });
mkdirSync(testsDir, { recursive: true });

writeFileSync(
  manifestFile,
  `import { QuestionMarkCircledIcon } from "lucide-react";
import type { ToolDescriptor } from "@/lib/registry";

// TODO: replace every placeholder below before the tool can ship. The
// \`satisfies ToolDescriptor\` check keeps the shape honest; the catalog gate
// (src/tools/tests/catalog-gate.spec.ts) keeps the content honest.
export const ${constName} = {
  slug: "${slug}",
  path: "/tools/${slug}",
  // TODO: human-facing tool name (e.g. "YAML to JSON Converter").
  name: "TODO: Tool name",
  // TODO: one-sentence job statement — the one consequential task this tool does.
  description: "TODO: one-sentence job statement.",
  // TODO: collection id from TOOL_COLLECTIONS in src/lib/registry.ts.
  collection: "developer-data",
  // TODO: pick a real lucide-react icon; QuestionMarkCircledIcon is a placeholder.
  icon: QuestionMarkCircledIcon,
  tags: ["TODO: search terms"],
  actions: ["TODO"],
  topics: ["TODO"],
  inputTypes: ["text"],
  outputTypes: ["text"],
  capabilities: ["copy"],
  status: { state: "beta", note: "TODO: honest beta note or switch to stable." },
  layout: "compact",
  processing: {
    // TODO: confirm the execution boundary. on-device tools must keep
    // dataSent: [], providers: [], and retention.app: "none".
    execution: "on-device",
    summary: "TODO: where does processing happen, and what (if anything) is sent?",
    dataSent: [],
    providers: [],
    retention: {
      app: "none",
      details: "TODO: honest retention disclosure.",
      providerControlled: false,
    },
  },
  relatedTools: ["TODO"],
  releasedAt: "TODO",
  reviewedAt: "TODO",
  limits: [
    // TODO: at least one limit per tool; the catalog gate requires one value
    // of 10+ characters. State what the tool cannot do, honestly.
    { label: "TODO: limit label", value: "TODO: limit value" },
  ],
  seoMeta: {
    // TODO: unique title/description/primaryKeyword (checked for uniqueness).
    title: "TODO: unique SEO title",
    description: "TODO: unique SEO description.",
    primaryKeyword: "TODO: primary keyword",
    keywords: ["TODO: primary keyword"],
    canonicalPath: "/tools/${slug}",
    indexable: true,
  },
} satisfies ToolDescriptor;
`,
);

writeFileSync(
  componentFile,
  `"use client";

// TODO: replace this placeholder with the real workspace UI.
export function ${pascalCase}Tool() {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        ${pascalCase} workspace placeholder — see the manifest TODOs and the
        gen:tool checklist printed by <code>npm run gen:tool</code>.
      </p>
    </div>
  );
}
`,
);

writeFileSync(
  testFile,
  `import { describe, expect, it } from "vitest";
import { ${constName} } from "../manifest";

// TODO: real engine tests. This skeleton only proves the scaffold wires up.
describe("${slug} scaffold", () => {
  it("exposes a manifest whose slug matches the directory", () => {
    expect(${constName}.slug).toBe("${slug}");
  });
});
`,
);

console.log(`Scaffolded src/tools/${slug}/:
  manifest.ts
  components/${slug}-tool.tsx
  tests/${slug}.spec.ts

Remaining manual checklist:
  1. Fill in every TODO in src/tools/${slug}/manifest.ts (name, description,
     collection, icon, tags, actions, topics, types, status, layout,
     processing summary, relatedTools, dates, limits, seoMeta).
  2. Add "${slug}" to TOOL_SLUGS in src/lib/registry.ts.
  3. Add a dynamic() loader entry keyed "${slug}" in src/tools/runtime.tsx.
  4. Add the manifest export to src/tools/index.ts.
  5. Add a guide entry to the matching pool in src/content/tool-guides/
     (Record<ToolSlug, ToolGuide> fails to compile until you do).
  6. Tool and collection counts are derived from the catalog — no count
     literals to update.
  7. Collection membership comes from the manifest; the hub page picks it up
     automatically.
  8. If the tool persists presets in localStorage, add the optional
     \`storage\` disclosure so /privacy stays generated-from-metadata.
  9. Run: npx tsc --noEmit && npm run lint && npm test
`);