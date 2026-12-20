import { readFileSync } from "node:fs";
import { z } from "zod";
import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { loadLocal } from "@workspace/config/local";
import { localUrl } from "@workspace/database";
loadLocal(".");
const testDatabase = localUrl(process.env.TEST_DATABASE_URL, "test");
const origins = {
  WEB_URL: "http://127.0.0.1:3000",
  APP_URL: "http://127.0.0.1:3001",
  API_URL: "http://127.0.0.1:3002",
  DOCS_URL: "http://127.0.0.1:3004",
};
// Rewrites live in build artifacts. Runtime values cannot redirect a staged build back to localhost.
const destinations = z.array(z.object({ source: z.string(), destination: z.string() }));
function checkBuild(name: "app" | "web", expected: Record<string, string>) {
  const path = `apps/${name}/.next/routes-manifest.json`;
  const manifest = z
    .object({ rewrites: z.object({ afterFiles: destinations }), redirects: destinations })
    .parse(JSON.parse(readFileSync(path, "utf8")));
  const routes = [...manifest.rewrites.afterFiles, ...manifest.redirects];
  for (const [source, target] of Object.entries(expected)) {
    if (routes.find((route) => route.source === source)?.destination !== target)
      throw Error(`Rebuild ${name} with local origins before testing. Run pnpm build.`);
  }
}
checkBuild("app", { "/api/:path*": origins.API_URL + "/api/:path*" });
checkBuild("web", {
  "/docs/:path*": origins.DOCS_URL + "/docs/:path*",
  "/login": origins.APP_URL + "/login",
});
export default defineConfig({
  testDir: "e2e",
  forbidOnly: true,
  workers: 1,
  timeout: 60000,
  use: { baseURL: origins.APP_URL, actionTimeout: 8000, reducedMotion: "reduce" },
  projects: [
    { name: "api", testMatch: "api.spec.ts" },
    ...(["desktop", "mobile"] as const).flatMap((device) =>
      (["dark", "light"] as const).map((colorScheme) => ({
        name: device + "-" + colorScheme,
        testMatch: "journey.spec.ts",
        use: {
          colorScheme,
          viewport:
            device === "desktop" ? { width: 1440, height: 940 } : { width: 390, height: 844 },
          isMobile: device === "mobile",
          hasTouch: device === "mobile",
        },
      })),
    ),
  ],
  webServer: (["api", "app", "web", "docs"] as const).map((name) => ({
    command: `pnpm --filter ${name} start`,
    url: {
      api: origins.API_URL + "/health",
      app: origins.APP_URL + "/login",
      web: origins.WEB_URL,
      docs: origins.DOCS_URL,
    }[name],
    reuseExistingServer: false,
    env: {
      ...origins,
      APP_ENV: "test",
      VERCEL_ENV: "",
      DATABASE_URL: name === "api" ? testDatabase : "",
      AUTH_SECRET: randomBytes(32).toString("hex"),
      MAIL_MODE: "capture",
      STRIPE_ENABLED: "false",
      TRIGGER_SECRET_KEY: "",
      TRIGGER_PROJECT_ID: "",
      POSTHOG_KEY: "",
      POSTHOG_HOST: "",
      AXIOM_TOKEN: "",
      AXIOM_DATASET: "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  })),
});
