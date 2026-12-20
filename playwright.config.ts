import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { origins } from "./e2e/environment";
import { localUrl } from "@workspace/database";
import { loadLocal } from "@workspace/config/local";
loadLocal(".", ["TEST_DATABASE_URL"]);
const testDatabase = process.env.TEST_DATABASE_URL
  ? localUrl(process.env.TEST_DATABASE_URL, "test")
  : "";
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
