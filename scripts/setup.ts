import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { serverConfig } from "@workspace/config/server";
import { localUrl } from "@workspace/database";
import { migrateUrl } from "@workspace/database/migrate";

if (process.env.VERCEL_ENV) throw Error("Run setup locally.");
const file = existsSync(".env") ? parseEnv(readFileSync(".env", "utf8")) : {};
const env = { ...file, ...process.env };
if ((env.APP_ENV ?? "local") !== "local") throw Error("Run setup only in APP_ENV=local.");
const random = () => randomBytes(32).toString("hex");
const password = env.POSTGRES_PASSWORD ?? random();
const generated = `postgresql://orion:${encodeURIComponent(password)}@127.0.0.1:54329/`;
const docker =
  !env.DATABASE_URL ||
  (env.ORION_COMPOSE === "1" && env.DATABASE_URL === generated + "orion_local");
const defaults: NodeJS.ProcessEnv = {
  APP_ENV: "local",
  APP_URL: "http://127.0.0.1:3001",
  AUTH_SECRET: random(),
  ...(docker
    ? {
        ORION_COMPOSE: "1",
        POSTGRES_PASSWORD: password,
        DATABASE_URL: `${generated}orion_local`,
        TEST_DATABASE_URL: `${generated}orion_test`,
      }
    : {}),
};
const settings = { ...defaults, ...env };
const app = serverConfig(settings);
const test = localUrl(settings.TEST_DATABASE_URL, "test");
const lines = Object.entries(defaults)
  .filter(([key]) => env[key] === undefined)
  .map(([key, value]) => `${key}=${value}`);
if (lines.length) appendFileSync(".env", `\n${lines.join("\n")}\n`, { mode: 0o600 });
if (docker) {
  try {
    execFileSync("docker", ["compose", "up", "-d", "--wait", "db"], { stdio: "inherit" });
  } catch {
    throw Error(
      "Start Docker Compose v2 or configure an existing local database as described in README.md.",
    );
  }
}
try {
  await migrateUrl(app.database);
  await migrateUrl(test);
  console.log(`Ready. Run pnpm dev and open http://127.0.0.1:3000`);
} catch {
  throw Error(
    "Check PostgreSQL, database names and credentials. Run pnpm db:migrate for schema diagnostics.",
  );
}
