import { resolve } from "node:path";
import { sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { bigint, pgTable, text } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

import { upgradeLegacy } from "./legacy";
import { isLoopback, localUrl, hostedMigrationUrl } from "./urls";

const journal = pgTable("orion_drizzle_migrations", {
  hash: text().notNull(),
  time: bigint("created_at", { mode: "number" }).notNull(),
});
const migrationsFolder = resolve(import.meta.dirname, "../drizzle");

export async function migrateUrl(url: string, schema = "public") {
  const parsed = new URL(url);
  const local = isLoopback(url);
  if (local) localUrl(url, parsed.pathname === "/orion_test" ? "test" : "local");
  else hostedMigrationUrl(url);
  if (
    schema !== "public" &&
    (!local || parsed.pathname !== "/orion_test" || !/^fixture_[a-f0-9]+$/.test(schema))
  )
    throw Error("Only isolated test schemas are allowed.");

  // A direct session serializes migrations across concurrent release jobs.
  const client = postgres(url, {
    max: 1,
    ssl: local ? false : "verify-full",
    connect_timeout: 10,
    connection: { search_path: schema, timezone: "UTC" },
    onnotice: () => {},
  });
  try {
    const db = drizzle(client);
    await db.execute(sql`SELECT pg_advisory_lock(7525312)`);
    const [existing] = await db.execute<{
      users: string | null;
      legacy: string | null;
      journal: string | null;
    }>(sql`
      SELECT to_regclass('users') AS users, to_regclass('orion_versions') AS legacy,
        to_regclass('orion_drizzle_migrations') AS journal`);
    let initialized = false;
    if (existing?.journal) {
      const migrations = readMigrationFiles({ migrationsFolder });
      const applied = await db.select().from(journal).orderBy(journal.time);
      initialized = applied.length > 0;
      for (const [index, entry] of applied.entries()) {
        const migration = migrations[index];
        if (migration?.hash !== entry.hash || migration.folderMillis !== entry.time) {
          throw Error("Drizzle migration history differs from the checked-in files.");
        }
      }
    }
    if ((existing?.legacy || initialized) && !existing?.users)
      throw Error("Missing users table in an initialized database.");
    if (existing?.legacy || (existing?.users && !initialized)) await upgradeLegacy(db);
    await migrate(db, {
      migrationsFolder,
      migrationsSchema: schema,
      migrationsTable: "orion_drizzle_migrations",
    });
  } finally {
    await client.end();
  }
}
