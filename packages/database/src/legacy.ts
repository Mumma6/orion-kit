import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { pgTable, text } from "drizzle-orm/pg-core";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

const history = pgTable("orion_versions", {
  file: text().primaryKey(),
  checksum: text().notNull(),
});

const files = [
  "001_legacy.sql",
  "002_identity.sql",
  "003_billing.sql",
  "004_customer_ownership.sql",
] as const;

// Only existing 1.x and intermediate Orion installations take this upgrade path.
// Keep its fixed input files byte-identical. All new changes belong in Drizzle Kit.
export async function upgradeLegacy(db: PostgresJsDatabase) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`CREATE TABLE IF NOT EXISTS orion_versions (
      file text PRIMARY KEY, checksum text NOT NULL
    )`);
    const applied = await tx.select().from(history).orderBy(history.file);
    if (applied.length > files.length) throw Error("Unknown legacy migration history");
    for (const [index, file] of files.entries()) {
      const script = readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8");
      const checksum = createHash("sha256").update(script).digest("hex");
      const previous = applied[index];
      if (previous) {
        if (previous.file !== file || previous.checksum !== checksum)
          throw Error(`Changed migration ${file}`);
        continue;
      }
      if (index === 0) {
        // Installations created with schema push have no reliable migration journal.
        await tx.execute(
          sql`SELECT id, name, email, password, email_verified, image, welcome_mail_sent, created_at, updated_at FROM users LIMIT 0`,
        );
        await tx.execute(
          sql`SELECT id, user_id, title, description, status, due_date, completed_at, created_at, updated_at FROM tasks LIMIT 0`,
        );
        await tx.execute(
          sql`SELECT id, user_id, theme, language, timezone, default_task_status, email_notifications, task_reminders, weekly_digest, push_notifications, created_at, updated_at FROM user_preferences LIMIT 0`,
        );
      } else {
        await tx.execute(sql.raw(script));
      }
      await tx.insert(history).values({ file, checksum });
    }
  });
}
