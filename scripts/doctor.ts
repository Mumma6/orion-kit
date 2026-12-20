import { loadLocal } from "@workspace/config/local";
import { serverConfig } from "@workspace/config/server";
import { withDatabase, localUrl } from "@workspace/database";
import { assertReady } from "@workspace/database/readiness";

loadLocal(".");
if (process.env.APP_ENV !== "local" || process.env.VERCEL_ENV)
  throw Error("Use doctor only after local setup.");
const settings = serverConfig();
for (const url of [
  localUrl(settings.database, "local"),
  localUrl(process.env.TEST_DATABASE_URL, "test"),
]) {
  await withDatabase(url, assertReady);
}
console.log("Both local databases are ready. Mail mode is", settings.mail.mode);
