import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadLocal, localDatabase } from "@workspace/config/server";

loadLocal();
if (process.env.APP_ENV !== "local" || process.env.ORION_COMPOSE !== "1")
  throw Error(
    "Studio requires the local Compose database. For another PostgreSQL server use its own admin client.",
  );
localDatabase(process.env.DATABASE_URL);
execFileSync("docker", ["compose", "--profile", "studio", "up", "-d", "studio"], {
  cwd: fileURLToPath(new URL("../../../", import.meta.url)),
  stdio: "inherit",
});
console.log("Adminer available on http://127.0.0.1:3003. Select PostgreSQL and use server db.");
