import { defineConfig } from "vitest/config";
import path from "path";

const templateRoot = path.resolve(import.meta.dirname);

export default defineConfig({
  root: templateRoot,
  // Use the automatic JSX runtime so React components under test don't need an
  // explicit `import React` in scope.
  esbuild: {
    jsx: "automatic",
  },
  resolve: {
    alias: {
      "@": path.resolve(templateRoot, "client", "src"),
      "@shared": path.resolve(templateRoot, "shared"),
      "@assets": path.resolve(templateRoot, "attached_assets"),
    },
  },
  test: {
    // Default to node for server tests; client tests that need a DOM opt in
    // per-file with a `// @vitest-environment jsdom` docblock.
    environment: "node",
    include: [
      "server/**/*.test.ts",
      "server/**/*.spec.ts",
      "client/src/lib/**/*.test.{ts,tsx}",
      "client/src/pages/**/*.test.{ts,tsx}",
      "client/src/components/**/*.test.{ts,tsx}",
    ],
  },
});
