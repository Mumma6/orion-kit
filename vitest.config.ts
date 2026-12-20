import { defineConfig } from "vitest/config";
import { loadLocal } from "@workspace/config/local";
loadLocal(".");
const roots = "{apps/*,packages/*,tests}";
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: [roots + "/**/*.test.{ts,tsx}"],
          exclude: ["**/*.integration.test.ts", "**/node_modules/**", "**/.next/**", "**/dist/**"],
        },
      },
      {
        test: {
          name: "integration",
          include: [roots + "/**/*.integration.test.ts"],
          fileParallelism: false,
          testTimeout: 30000,
          hookTimeout: 30000,
        },
      },
    ],
  },
});
