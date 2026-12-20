import { defineConfig } from "@playwright/test";
import { testConfig } from "./tests/database.js";
const settings = testConfig();
export default defineConfig({
  testDir: "./e2e",
  forbidOnly: true,
  workers: 1,
  timeout: 45000,
  use: { actionTimeout: 7000, baseURL: settings.origin, reducedMotion: "reduce" },
  projects: [
    {
      name: "desktop-light",
      use: { viewport: { width: 1440, height: 940 }, colorScheme: "light" },
    },
    {
      name: "mobile-dark",
      use: {
        viewport: { width: 390, height: 844 },
        colorScheme: "dark",
        isMobile: true,
        hasTouch: true,
      },
    },
    { name: "desktop-dark", use: { viewport: { width: 1440, height: 940 }, colorScheme: "dark" } },
    {
      name: "mobile-light",
      use: {
        viewport: { width: 390, height: 844 },
        colorScheme: "light",
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: (["web", "docs", "api", "app"] as const).map((name) => {
    const urls = {
      app: settings.origin,
      web: "http://127.0.0.1:3956",
      docs: "http://127.0.0.1:3957",
      api: "http://127.0.0.1:3958",
    };
    const origin = urls[name];
    return {
      command: `node apps/${name}/dist/index.js`,
      url: `${origin}/health`,
      reuseExistingServer: false,
      env: {
        APP_ENV: "test",
        APP_URL: urls.app,
        WEB_URL: urls.web,
        API_URL: urls.api,
        DOCS_URL: urls.docs,
        PORT: new URL(origin).port,
        DATABASE_URL: name === "api" || name === "app" ? settings.db : "",
        AUTH_SECRET: name === "app" ? settings.secret : "",
        MAIL_MODE: "capture",
        STRIPE_ENABLED: "false",
        AXIOM_TOKEN: "",
        AXIOM_DATASET: "",
        POSTHOG_KEY: "",
        POSTHOG_HOST: "",
      },
    };
  }),
});
