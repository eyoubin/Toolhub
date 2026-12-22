import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      cn: path.resolve(__dirname, "node_modules/cn"),
    },
  },
  test: {
    include: [
      "src/tools/**/tests/**/*.spec.ts",
      "src/tools/**/tests/**/*.bench.ts",
    ],
  },
});
