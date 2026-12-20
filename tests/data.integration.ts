import { billing } from "@workspace/payment";
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { hash } from "bcryptjs";
import { Pool } from "pg";
import { testConfig } from "./database.js";
import { migrate } from "@workspace/database/migrate";
import { database } from "@workspace/database";
import { identity, save, erase } from "@workspace/auth";
import { portal, provider, reconcile } from "@workspace/payment/stripe";
import { membership } from "@workspace/payment/plans";
import { create, edit, list, remove } from "../apps/app/src/tasks/model.js";
const settings = testConfig();
const pool = database(settings.db);
before(() => migrate(pool));
after(() => pool.end());
const fixture = async () => {
  const id = randomUUID();
  await pool.query("INSERT INTO users(id,email,name) VALUES($1,$2,'A')", [id, `${id}@example.org`]);
  return id;
};

test("legacy push, orphan rollback, bcrypt login, IDs and paid access survive a settings change", async (t) => {
  const schema = `fixture_${randomUUID().replaceAll("-", "")}`;
  await pool.query(`CREATE SCHEMA ${schema}`);
  const legacy = new Pool({ connectionString: settings.db, options: `-c search_path=${schema}` });
  t.after(async () => {
    await legacy.end();
    await pool.query(`DROP SCHEMA ${schema} CASCADE`);
  });
  await legacy.query(readFileSync("packages/database/migrations/001_legacy.sql", "utf8"));
  await legacy.query("INSERT INTO tasks(user_id,title) VALUES('legacy','First')");
  await assert.rejects(migrate(legacy), /orphaned/);
  await legacy.query(
    "INSERT INTO users(id,email,password,email_verified) VALUES('legacy','Old@example.org',$1,true)",
    [await hash("old123", 10)],
  );
  await legacy.query(`INSERT INTO user_preferences(user_id,theme,plan,stripe_customer_id,stripe_subscription_id,stripe_subscription_status,stripe_price_id,stripe_current_period_end)
 VALUES('legacy','dark','pro','cus_old','sub_old','active','price_old',now()+interval '30 days')`);
  await migrate(legacy);
  await migrate(legacy);
  const auth = identity(legacy, settings);
  const signed = await auth.api.signInEmail({
    body: { email: "old@example.org", password: "old123" },
  });
  assert.equal(signed.user.id, "legacy");
  assert.equal((await legacy.query("SELECT theme FROM user_preferences")).rows[0].theme, "dark");
  // No v1 preference, even one containing real identifiers, can authorize portal access.
  const stripe = provider({
    key: "sk_test_fixture",
    webhook: "whsec_fixture",
    pro: "price_old",
    enterprise: "price_enterprise",
  });
  let mappedOwner = "someone-else";
  t.mock.method(stripe.sdk.subscriptions, "list", async () => ({
    has_more: false,
    data: [
      {
        metadata: { userId: mappedOwner },
        id: "sub_old",
        status: "active",
        cancel_at_period_end: false,
        items: {
          data: [
            {
              price: { id: "price_old" },
              current_period_end: Math.floor(Date.now() / 1000) + 86400,
            },
          ],
        },
      },
    ],
  }));
  await assert.rejects(reconcile(legacy, stripe), /owner/);
  await assert.rejects(portal(legacy, stripe, "legacy", settings.origin), /No billing/);
  assert.equal((await membership(legacy, "legacy")).plan, "free");
  mappedOwner = "legacy";
  await reconcile(legacy, stripe);
  await save(legacy, "legacy", { name: "New", theme: "light", timezone: "UTC" });
  assert.equal((await membership(legacy, "legacy")).plan, "pro");
  assert.deepEqual(
    (await legacy.query("SELECT user_id,subscription_id,customer_id,price_id FROM billing")).rows,
    [
      {
        user_id: "legacy",
        subscription_id: "sub_old",
        customer_id: "cus_old",
        price_id: "price_old",
      },
    ],
  );
  assert.deepEqual((await legacy.query("SELECT id,user_id,title FROM tasks")).rows, [
    { id: 1, user_id: "legacy", title: "First" },
  ]);
});
test("real signup, verification, session rotation, revocation and expiry", async () => {
  const auth = identity(pool, settings);
  const email = `${randomUUID()}@example.org`;
  const body = { email, password: "orion sample pass" };
  const id = (await auth.api.signUpEmail({ body: { ...body, name: "Tester" } })).user.id;
  await assert.rejects(auth.api.signInEmail({ body }));
  const link = (await pool.query("SELECT link FROM mail WHERE recipient=$1 LIMIT 1", [email]))
    .rows[0].link;
  await auth.api.verifyEmail({ query: { token: new URL(link).searchParams.get("token") ?? "" } });
  const login = async () => {
    const response = await auth.api.signInEmail({ body, asResponse: true });
    const cookie = response.headers.getSetCookie()[0];
    assert.match(cookie ?? "", /HttpOnly/i);
    return new Headers({ cookie: cookie?.split(";")[0] ?? "" });
  };
  const first = await login();
  assert.equal((await auth.api.getSession({ headers: first }))?.user.id, id);
  await auth.api.signOut({ headers: first });
  const second = await login();
  assert.notEqual(first.get("cookie"), second.get("cookie"));
  assert.equal(await auth.api.getSession({ headers: first }), null);
  await pool.query('UPDATE session SET "expiresAt"=now()-interval \'1 hour\' WHERE "userId"=$1', [
    id,
  ]);
  assert.equal(await auth.api.getSession({ headers: second }), null);
  await erase(pool, billing(pool, settings).guardDeletion, id);
});
test("owner predicates, stable pages, status totals, quota race and retry", async () => {
  const user = await fixture(),
    other = await fixture();
  await pool.query(
    "INSERT INTO tasks(user_id,title) SELECT $1,'T'||i FROM generate_series(1,9) i",
    [user],
  );
  const results = await Promise.allSettled(
    Array.from({ length: 6 }, () => create(pool, user, { title: "Race", status: "cancelled" })),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const initial = await list(pool, user, { page: 1 });
  assert.equal(initial.total, 10);
  assert.equal(initial.items.length, 8);
  const id = initial.items[0]?.id;
  assert.ok(id);
  assert.equal((await list(pool, other, { page: 1 })).total, 0);
  await assert.rejects(edit(pool, other, id, { title: "No", status: "todo" }), /available/);
  await assert.rejects(remove(pool, other, id), /available/);
  const filtered = await list(pool, user, { status: "cancelled", page: 1 });
  assert.equal(filtered.counts.todo, 9);
  assert.equal(filtered.counts.cancelled, 1);
  assert.equal(filtered.items.length, 1);
  assert.ok(initial.items.every((item) => item.id > 0));
  const next = await list(pool, user, { page: 2 });
  assert.equal(new Set([...initial.items, ...next.items].map((t) => t.id)).size, 10);
  await edit(pool, user, id, { status: "completed", title: "Done" });
  assert.equal((await list(pool, user, { page: 1 })).counts.completed, 1);
  await remove(pool, user, id);
  await create(pool, user, { title: "Retry" });
  await erase(pool, billing(pool, settings).guardDeletion, user);
  assert.equal((await list(pool, user, { page: 1 })).total, 0);
  await erase(pool, billing(pool, settings).guardDeletion, other);
});

test("reset links are single use, revoke prior sessions and replace the old password", async () => {
  const auth = identity(pool, settings);
  const email = `${randomUUID()}@example.org`;
  const body = { email, password: "original long password" };
  const user = (await auth.api.signUpEmail({ body: { ...body, name: "Tester" } })).user.id;
  const token = async (action: string) => {
    const result = await pool.query("SELECT link FROM mail WHERE recipient=$1 AND link LIKE $2", [
      email,
      `%/${action}?%`,
    ]);
    return new URL(result.rows[0].link).searchParams.get("token") ?? "";
  };
  await auth.api.verifyEmail({ query: { token: await token("verify") } });
  const response = await auth.api.signInEmail({ body, asResponse: true });
  const headers = new Headers({ cookie: response.headers.getSetCookie()[0]?.split(";")[0] ?? "" });
  assert.equal((await auth.api.getSession({ headers }))?.user.id, user);
  await auth.api.requestPasswordReset({ body: { email } });
  const reset = { token: await token("reset"), newPassword: "a new long password" };
  await auth.api.resetPassword({ body: reset });
  await assert.rejects(auth.api.resetPassword({ body: reset }));
  assert.equal(await auth.api.getSession({ headers }), null);
  await assert.rejects(auth.api.signInEmail({ body }));
  assert.equal(
    (await auth.api.signInEmail({ body: { email, password: reset.newPassword } })).user.id,
    user,
  );
  await erase(pool, billing(pool, settings).guardDeletion, user);
});
