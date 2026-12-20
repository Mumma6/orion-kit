import { config, loadLocal, localDatabase } from "@workspace/config/server";
import { database } from "@workspace/database";
import { product } from "./product.js";
loadLocal();
const settings = config(process.env);
if (settings.mode !== "local") throw Error("Seeding requires APP_ENV=local.");
const pool = database(localDatabase(settings.db));
try {
  const row = await pool.query("SELECT id FROM users WHERE email=$1 AND email_verified", [
    process.env.SEED_EMAIL?.toLowerCase(),
  ]);
  if (!row.rowCount) throw Error("Use SEED_EMAIL for a verified local user.");
  await product.seed(pool, row.rows[0].id);
  console.log("Local workspace ready.");
} finally {
  await pool.end();
}
