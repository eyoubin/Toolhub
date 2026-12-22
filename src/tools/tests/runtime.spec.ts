import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TOOL_SLUGS } from "@/lib/registry";

const runtimePath = fileURLToPath(new URL("../runtime.tsx", import.meta.url));
const runtimeSource = readFileSync(runtimePath, "utf8");
const importPattern = /import\("\.\/([^"?]+\/components\/[^"?]+)"\)/g;
const runtimeImports = [...runtimeSource.matchAll(importPattern)].map(
  (match) => match[1],
);

describe("tool runtime registry integrity", () => {
  it("contains one explicit dynamic import per catalog slug", () => {
    expect(runtimeImports).toHaveLength(TOOL_SLUGS.length);
    expect(new Set(runtimeImports).size).toBe(runtimeImports.length);

    for (const slug of TOOL_SLUGS) {
      const quotedDynamicKey = `\"${slug}\": dynamic(`;
      const bareDynamicKey = `${slug}: dynamic(`;
      expect(
        runtimeSource.includes(quotedDynamicKey) ||
          runtimeSource.includes(bareDynamicKey),
      ).toBe(true);
    }
  });

  it("keeps each static import literal directly inside dynamic()", () => {
    expect(runtimeSource).not.toMatch(/import\(`[^`]*\$\{/);
    expect(runtimeSource).not.toMatch(/import\((?!["'])/);
    expect(runtimeSource).not.toContain("dynamicTool");

    for (const runtimeImport of runtimeImports) {
      const escapedImport = runtimeImport.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      expect(runtimeSource).toMatch(
        new RegExp(`dynamic\\([\\s\\S]{0,80}import\\(\"\\./${escapedImport}\"\\)`),
      );
    }
  });
});
