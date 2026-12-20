import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import ts from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";
import next from "@next/eslint-plugin-next";
import prettier from "eslint-config-prettier";

export default defineConfig(
  globalIgnores([
    "**/dist/**",
    "**/.next/**",
    "**/.astro/**",
    "**/.turbo/**",
    "**/next-env.d.ts",
    "**/.trigger/**",
    "**/playwright-report/**",
    "**/test-results/**",
    "**/coverage/**",
  ]),
  {
    files: ["**/*.{mjs,cjs,js}"],
    extends: [js.configs.recommended],
    languageOptions: { globals: { process: "readonly", module: "readonly", URL: "readonly" } },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ts.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],
    },
  },
  {
    files: ["**/*.tsx", "apps/{app,web}/**/*.ts", "packages/ui/**/*.ts"],
    plugins: { "react-hooks": hooks },
    rules: {
      ...hooks.configs.flat.recommended.rules,
      "react-hooks/exhaustive-deps": "error",
    },
  },
  {
    files: ["apps/{app,api,web}/**/*.{ts,tsx}"],
    plugins: { "@next/next": next },
    settings: { next: { rootDir: ["apps/web/", "apps/app/", "apps/api/"] } },
    rules: { ...next.configs.recommended.rules, ...next.configs["core-web-vitals"].rules },
  },
  prettier,
);
