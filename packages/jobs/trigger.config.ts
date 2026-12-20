import { defineConfig } from "@trigger.dev/sdk";
export default defineConfig({
  project: process.env.TRIGGER_PROJECT_ID ?? "",
  dirs: ["./trigger"],
  maxDuration: 60,
  retries: { enabledInDev: false },
});
