import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@india-solar/engine": path.resolve(__dirname, "packages/engine-india/src/index.ts"),
      "@india-solar/proposal-pdf": path.resolve(__dirname, "packages/proposal-pdf/src/index.ts"),
      "@india-solar/seo-gates": path.resolve(__dirname, "packages/seo-gates/src/index.ts"),
      "@india-solar/data-pipeline": path.resolve(__dirname, "packages/data-pipeline/src/index.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts", "packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts"],
    exclude: ["vendor/**", "node_modules/**", "apps/*/e2e/**"],
    testTimeout: 15000,
  },
});
