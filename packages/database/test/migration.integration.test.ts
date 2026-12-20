import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { expect, test } from "vitest";
import { localUrl } from "../src/client";
import { upgradeLegacy } from "../src/legacy";
import { assertReady } from "../src/readiness";
import { migrateUrl } from "../src/migrate";
import { account, billing, tasks, users, preferences, session } from "../src/schema";

const url = localUrl(process.env.TEST_DATABASE_URL, "test");
function fixture() {
  const schema = "fixture_" + randomUUID().replaceAll("-", "");
  const client = postgres(url, { max: 1, connection: { search_path: schema }, onnotice: () => {} });
  const db = drizzle(client);
  return {
    db,
    migrate: () => migrateUrl(url, schema),
    init: () => db.execute(sql`CREATE SCHEMA ${sql.identifier(schema)}`),
    cleanup: async () => {
      try {
        await db.execute(sql`DROP SCHEMA ${sql.identifier(schema)} CASCADE`);
      } finally {
        await client.end();
      }
    },
  };
}

test("a fresh database can be migrated concurrently and rejects a modified journal", async ({
  onTestFinished,
}) => {
  const { db, init, migrate, cleanup } = fixture();
  await init();
  onTestFinished(cleanup);
  await expect(assertReady(db)).rejects.toThrow();
  await Promise.all([migrate(), migrate()]);
  await assertReady(db);
  await db.insert(users).values({ id: "owner", email: "user@example.org", name: "A" });
  await db.insert(tasks).values({ userId: "owner", title: "Keep my task" });
  await migrate();
  expect(await db.$count(tasks)).toBe(1);
  await db.delete(users).where(eq(users.id, "owner"));
  expect(await db.$count(tasks)).toBe(0);
  await db.execute(sql`UPDATE orion_drizzle_migrations SET hash='modified'`);
  await expect(migrate()).rejects.toThrow("history differs");
});

test("schema-push installs reject orphaned rows then preserve IDs, credentials, preferences and untrusted subscriptions", async ({
  onTestFinished,
}) => {
  const { db, init, migrate, cleanup } = fixture();
  await init();
  onTestFinished(cleanup);
  await db.execute(
    sql.raw(readFileSync(new URL("../migrations/001_legacy.sql", import.meta.url), "utf8")),
  );
  await db.execute(sql`INSERT INTO tasks(user_id,title) VALUES('legacy','First')`);
  await expect(migrate()).rejects.toThrow();
  const [unmodified] = await db.execute(sql`SELECT to_regclass('account') as table_name`);
  expect(unmodified?.table_name).toBeNull();
  const digest = "$2b$10$" + "x".repeat(53);
  await db.execute(
    sql`INSERT INTO users (id,email,password,email_verified) VALUES ('legacy','ALex@example.org',${digest},true)`,
  );
  await db.execute(sql`INSERT INTO user_preferences(user_id,theme,plan,stripe_customer_id,stripe_subscription_id,stripe_subscription_status,stripe_price_id,stripe_current_period_end)
    VALUES('legacy','dark','pro','cus_example','sub_example','active','price_example',now()+interval '30 days')`);
  await migrate();
  await migrate();
  expect(await db.select().from(users)).toMatchObject([
    { id: "legacy", email: "alex@example.org", emailVerified: true },
  ]);
  expect(await db.select().from(account)).toMatchObject([
    { userId: "legacy", providerId: "credential", password: digest },
  ]);
  expect(await db.select().from(tasks)).toMatchObject([
    { id: 1, userId: "legacy", title: "First" },
  ]);
  expect(await db.select().from(preferences)).toMatchObject([{ userId: "legacy", theme: "dark" }]);
  expect(await db.select().from(billing)).toMatchObject([
    {
      userId: "legacy",
      plan: "pro",
      customerId: "cus_example",
      subscriptionId: "sub_example",
      customerVerified: false,
    },
  ]);
  await db.execute(sql`UPDATE orion_versions SET checksum='changed' WHERE file='002_identity.sql'`);
  await expect(migrate()).rejects.toThrow("Changed migration");
});

test("an installation already on 004 keeps verified paid ownership and existing sessions", async ({
  onTestFinished,
}) => {
  const { db, init, migrate, cleanup } = fixture();
  await init();
  onTestFinished(cleanup);
  await db.execute(
    sql.raw(readFileSync(new URL("../migrations/001_legacy.sql", import.meta.url), "utf8")),
  );
  await upgradeLegacy(db);
  await db.insert(users).values({ id: "old", name: "Orion", email: "old@example.org" });
  await db
    .insert(billing)
    .values({ userId: "old", customerVerified: true, plan: "pro", customerId: "cus_preserved" });
  const now = new Date();
  await db.insert(session).values({
    id: "session",
    userId: "old",
    token: randomUUID(),
    expiresAt: new Date(now.valueOf() + 60000),
    createdAt: now,
    updatedAt: now,
  });
  await migrate();
  await migrate();
  expect(await db.select({ userId: session.userId }).from(session)).toEqual([{ userId: "old" }]);
  expect(await db.select().from(billing)).toMatchObject([
    { userId: "old", customerId: "cus_preserved", plan: "pro", customerVerified: true },
  ]);
  expect(await db.execute(sql`SELECT file FROM orion_versions`)).toHaveLength(4);
});
