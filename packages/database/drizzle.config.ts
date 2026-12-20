import { defineConfig } from "drizzle-kit";
import { loadLocal } from "@workspace/config/local";
import { localUrl } from "./src/urls";

const studio = process.argv.includes("studio");
if (studio) loadLocal("../..");

export default defineConfig({
  schema: "./src/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  migrations: { schema: "public", table: "orion_drizzle_migrations" },
  ...(studio ? { dbCredentials: { url: localUrl(process.env.DATABASE_URL, "local") } } : {}),
});
