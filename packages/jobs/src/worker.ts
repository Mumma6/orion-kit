import type { Pool } from "pg";
import type { Config } from "@workspace/config/server";
import { deliver } from "@workspace/email";
export async function runJobs(pool: Pool, settings: Config) {
  await pool.query("DELETE FROM requests WHERE until_at<now()");
  await pool.query('DELETE FROM session WHERE "expiresAt"<now()');
  await pool.query('DELETE FROM verification WHERE "expiresAt"<now()');
  await pool.query("DELETE FROM mail WHERE created_at<now()-interval '1 hour'");
  let processed = 0;
  while (processed < 20 && (await deliver(pool, settings))) processed++;
  const failed = await pool.query(
    "SELECT count(*)::int AS n FROM mail WHERE NOT capture AND attempts>0",
  );
  return { processed, failed: failed.rows[0].n };
}
