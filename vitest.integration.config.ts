import { defineConfig } from "vitest/config";
import path from "node:path";

// Integration tests need a disposable Postgres; see tests/integration/setup.ts.
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@config": path.resolve(import.meta.dirname, "config"),
    },
  },
  test: {
    include: ["tests/integration/**/*.test.ts"],
    setupFiles: ["tests/integration/setup.ts"],
    environment: "node",
    fileParallelism: false,
  },
});
