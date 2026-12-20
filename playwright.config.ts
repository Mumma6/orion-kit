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
  webServer: {
    command: "node dist/main.js",
    url: `${settings.origin}/health`,
    reuseExistingServer: false,
    env: {
      APP_ENV: "test",
      APP_URL: settings.origin,
      PORT: "3955",
      DATABASE_URL: settings.db,
      AUTH_SECRET: settings.secret,
      MAIL_MODE: "capture",
      STRIPE_ENABLED: "false",
      AXIOM_TOKEN: "",
      AXIOM_DATASET: "",
      POSTHOG_KEY: "",
      POSTHOG_HOST: "",
    },
  },
});
