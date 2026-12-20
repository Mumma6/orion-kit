import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import type { Pool } from "pg";
import { database, transaction } from "./client.js";

export const migrations = new URL("../migrations/", import.meta.url);
export async function migrate(pool: Pool) {
  await transaction(pool, async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(7525312)");
    await db.query(
      "CREATE TABLE IF NOT EXISTS orion_versions (file text PRIMARY KEY, checksum text NOT NULL)",
    );
    const done = await db.query<{ file: string; checksum: string }>(
      "SELECT file,checksum FROM orion_versions ORDER BY file",
    );
    const files = readdirSync(migrations)
      .filter((f) => /^\d{3}_.*\.sql$/.test(f))
      .sort();
    if (!files.length || done.rows.length > files.length) throw Error("Missing migration files");
    for (const [i, file] of files.entries()) {
      const sql = readFileSync(new URL(file, migrations), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const applied = done.rows[i];
      if (applied) {
        if (applied.file !== file || applied.checksum !== checksum)
          throw Error(`Changed migration ${file}`);
        continue;
      }
      const baseline =
        i === 0 && (await db.query("SELECT to_regclass('users') AS existing")).rows[0].existing;
      if (baseline) {
        // Validate the legacy shape even for installations created with drizzle-kit push.
        await db.query(
          "SELECT id,name,email,email_verified,image,password,welcome_mail_sent,created_at,updated_at FROM users LIMIT 0",
        );
        await db.query(
          "SELECT id,user_id,title,status,description,due_date,completed_at,created_at,updated_at FROM tasks LIMIT 0",
        );
        await db.query(
          "SELECT id,user_id,theme,language,timezone,default_task_status,email_notifications,task_reminders,weekly_digest,push_notifications,updated_at FROM user_preferences LIMIT 0",
        );
      } else await db.query(sql);
      await db.query("INSERT INTO orion_versions VALUES ($1,$2)", [file, checksum]);
    }
  });
}
export async function migrateUrl(url: string) {
  const pool = database(url);
  try {
    await migrate(pool);
  } finally {
    await pool.end();
  }
}
