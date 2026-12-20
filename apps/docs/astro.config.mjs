import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

// Preserve bookmarks from the original Starlight site and the intermediate /docs routes.
const guides = {
  architecture: [
    "apps/api",
    "apps/app",
    "apps/docs",
    "apps",
    "apps/web",
    "architecture/overview",
    "packages",
  ],
  database: ["apps/studio", "packages/database"],
  tasks: [
    "architecture/type-system",
    "guide/zod",
    "packages/types",
    "reference/integrations/rate-limiting",
  ],
  customize: [
    "getting-started/customization",
    "reference/integrations/ai",
    "reference/integrations/cms",
    "reference/integrations/file-uploads",
    "reference/integrations/i18n",
    "reference/integrations/realtime",
    "reference/integrations/search",
  ],
  deployment: [
    "getting-started/deployment",
    "getting-started/troubleshooting",
    "guide/deployment",
    "guide/environment-variables",
    "guide/error-handling",
    "packages/analytics",
    "packages/observability",
  ],
  "": ["getting-started", "guide", "introduction", "learning-paths", "quick-start"],
  services: [
    "getting-started/integrations",
    "guide/accounts-setup",
    "guide/stripe-payments",
    "packages/auth",
    "packages/email",
    "packages/jobs",
    "packages/payment",
    "reference/integrations",
    "reference/integrations/auth",
  ],
  testing: ["guide/e2e-testing", "guide/testing"],
  dashboard: ["guide/forms", "guide/tanstack-query", "packages/ui"],
};
const aliases = Object.entries(guides).flatMap(([guide, sources]) =>
  sources.flatMap((source) =>
    ["/", "/docs/"].map((prefix) => [prefix + source, guide ? "/docs/" + guide + "/" : "/docs/"]),
  ),
);

export default defineConfig({
  site:
    process.env.DOCS_URL ??
    (process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : "http://127.0.0.1:3004"),
  redirects: {
    ...Object.fromEntries(aliases),
    "/docs/billing": "/docs/services/#reconcile-a-subscription",
    "/home": "/docs/",
    "/docs/start": "/docs/",
    "/docs/migration": "/docs/database/",
    "/docs/operations": "/docs/deployment/",
  },
  integrations: [
    starlight({
      title: "Orion Kit",
      expressiveCode: { defaultProps: { wrap: true } },
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/Mumma6/orion-kit" }],
      customCss: ["./src/theme.css"],
      sidebar: [
        {
          label: "Get started",
          items: [
            "docs",
            "docs/architecture",
            "docs/decisions",
            "docs/tasks",
            "docs/dashboard",
            "docs/customize",
          ],
        },
        {
          label: "Run Orion",
          items: ["docs/database", "docs/services", "docs/testing", "docs/deployment"],
        },
      ],
    }),
  ],
});
