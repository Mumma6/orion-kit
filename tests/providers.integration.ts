import Fastify from "fastify";
import { httpOptions } from "@workspace/http";
import { product } from "../apps/app/src/product.js";
import { billing } from "@workspace/payment";
import { resend } from "@workspace/email/transport";
import { api } from "../apps/api/src/service.js";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { database } from "@workspace/database";
import { testConfig } from "./database.js";
import { migrate } from "@workspace/database/migrate";
import { checkout, portal, provider, receive, reconcile } from "@workspace/payment/stripe";
import { membership } from "@workspace/payment/plans";
import { server } from "../apps/app/src/service.js";
import { create } from "../apps/app/src/tasks/model.js";
import { deliver } from "@workspace/email";
import { observe } from "@workspace/observability";
import { erase } from "@workspace/auth";
const settings = testConfig();
const pool = database(settings.db);
before(() => migrate(pool));
after(() => pool.end());
const keys = {
  key: "sk_test_fixture",
  webhook: "whsec_fixture",
  pro: "price_pro",
  enterprise: "price_enterprise",
};

test("checkout binds actor and price, portal rejects a stranger, redirects grant nothing", async (t) => {
  const user = randomUUID(),
    other = randomUUID(),
    customer = `cus_${user}`;
  const service = provider(keys);
  await pool.query("INSERT INTO users(id,email,name) VALUES($1,$2,'A'),($3,$4,'B')", [
    user,
    `${user}@example.org`,
    other,
    `${other}@example.org`,
  ]);
  t.after(() => pool.query("DELETE FROM users WHERE id IN ($1,$2)", [user, other]));
  t.mock.method(service.sdk.customers, "create", async (data: unknown) => {
    assert.deepEqual(data, { metadata: { userId: user } });
    return { id: customer };
  });
  t.mock.method(service.sdk.checkout.sessions, "create", async (data: unknown) => {
    assert.deepEqual(data, {
      mode: "subscription",
      subscription_data: { metadata: { userId: user } },
      customer,
      success_url: `${settings.origin}/dashboard/billing?returned=1`,
      cancel_url: `${settings.origin}/dashboard/billing`,
      line_items: [{ price: keys.pro, quantity: 1 }],
    });
    return {
      url: "https://checkout.stripe.com/example",
      expires_at: Math.floor(Date.now() / 1000) + 1800,
    };
  });
  t.mock.method(service.sdk.subscriptions, "list", async () => ({ data: [], has_more: false }));
  t.mock.method(service.sdk.billingPortal.sessions, "create", async (data: unknown) => {
    assert.deepEqual(data, { customer, return_url: `${settings.origin}/dashboard/billing` });
    return { url: "https://billing.stripe.com/example" };
  });
  await assert.rejects(checkout(pool, service, user, settings.origin, "price_other"));
  assert.match(await checkout(pool, service, user, settings.origin, "pro"), /checkout.stripe.com/);
  assert.equal((await membership(pool, user)).plan, "free");
  await assert.rejects(
    checkout(pool, service, user, settings.origin, "enterprise"),
    /already open/,
  );
  await assert.rejects(portal(pool, service, other, settings.origin), /No billing/);
  assert.match(await portal(pool, service, user, settings.origin), /billing.stripe.com/);
  await assert.rejects(
    erase(pool, billing(pool, settings, service).guardDeletion, user),
    /checkout/,
  );
});

test("raw signatures, duplicate concurrency, rollback, retry, stale delivery, renewal and cancellation", async (t) => {
  const service = provider(keys);
  const app = api(Fastify(httpOptions), pool, settings, billing(pool, settings, service));
  const user = randomUUID(),
    customer = `cus_${user}`;
  await pool.query("INSERT INTO users(id,email,name) VALUES($1,$2,'A')", [
    user,
    `${user}@example.org`,
  ]);
  await pool.query("INSERT INTO billing(user_id,customer_id) VALUES($1,$2)", [user, customer]);
  await pool.query("INSERT INTO tasks(user_id,title) SELECT $1,'T' FROM generate_series(1,10)", [
    user,
  ]);
  t.after(async () => {
    await app.close();
    await pool.query("DELETE FROM users WHERE id=$1", [user]);
  });
  let status = "active",
    fail = true,
    period = Math.floor(Date.now() / 1000) + 86400,
    calls = 0;
  t.mock.method(service.sdk.subscriptions, "list", async (data: { customer: string }) => {
    assert.equal(data.customer, customer);
    calls++;
    if (fail) throw Error("provider interrupted");
    return {
      has_more: false,
      data: [
        {
          status,
          metadata: { userId: user },
          id: `sub_${user}`,
          customer,
          cancel_at_period_end: false,
          items: { data: [{ price: { id: keys.pro }, current_period_end: period }] },
        },
      ],
    };
  });
  const fixture = (id: string) => {
    const payload = JSON.stringify(
      {
        id,
        type: "customer.subscription.updated",
        created: 1,
        data: { object: { customer, status: "active" } },
      },
      null,
      2,
    );
    const signature = service.sdk.webhooks.generateTestHeaderString({
      payload,
      secret: keys.webhook,
    });
    return { payload, signature };
  };
  const first = fixture(user);
  const post = (payload: string) =>
    app.inject({
      method: "POST",
      url: "/webhooks/stripe",
      headers: {
        host: new URL(settings.origin).host,
        "content-type": "application/json",
        "stripe-signature": first.signature,
      },
      payload,
    });
  assert.equal((await post(`${first.payload} `)).statusCode, 400);
  assert.equal((await post(first.payload)).statusCode, 500);
  assert.equal((await pool.query("SELECT * FROM stripe_events WHERE id=$1", [user])).rowCount, 0);
  fail = false;
  const deliveries = await Promise.all(Array.from({ length: 6 }, () => post(first.payload)));
  assert.ok(deliveries.every((r) => r.statusCode === 200));
  assert.equal(calls, 2);
  assert.equal((await pool.query("SELECT * FROM stripe_events WHERE id=$1", [user])).rowCount, 1);
  assert.equal((await membership(pool, user)).plan, "pro");
  await create(pool, user, { title: "Above ten" });
  await assert.rejects(
    erase(pool, billing(pool, settings, service).guardDeletion, user),
    /subscription/,
  );
  const notify = async () => {
    const { payload, signature } = fixture(randomUUID());
    await receive(pool, service, Buffer.from(payload), signature);
  };
  status = "past_due";
  await notify();
  await assert.rejects(create(pool, user, { title: "Over quota" }), /limit/);
  status = "active";
  period += 86400;
  await reconcile(pool, service);
  assert.equal((await membership(pool, user)).period_end?.getTime(), period * 1000);
  status = "canceled";
  await notify();
  await notify();
  assert.equal((await membership(pool, user)).plan, "free");
  await assert.rejects(create(pool, user, { title: "Denied" }), /limit/);
  await erase(pool, billing(pool, settings, service).guardDeletion, user);
});

test("failed mail retries with the same provider key and concurrent workers do not double-send", async () => {
  const id = randomUUID();
  const mailSettings = { ...settings, resend: { key: "fixture", from: "orion@example.org" } };
  await pool.query(
    "INSERT INTO mail(id,recipient,link,subject,capture) VALUES($1,'example@example.org',$2,'Verify',false)",
    [id, `${settings.origin}/verify?token=${id}`],
  );
  const sent: string[] = [];
  const send: typeof fetch = async (_, options) => {
    sent.push(new Headers(options?.headers).get("Idempotency-Key") ?? "");
    return new Response(null, { status: sent.length === 1 ? 503 : 200 });
  };
  assert.equal(await deliver(pool, mailSettings, resend(mailSettings.resend, send)), false);
  await pool.query("UPDATE mail SET retry_at=now() WHERE id=$1", [id]);
  const result = await Promise.all([
    deliver(pool, mailSettings, resend(mailSettings.resend, send)),
    deliver(pool, mailSettings, resend(mailSettings.resend, send)),
  ]);
  assert.equal(result.filter(Boolean).length, 1);
  assert.deepEqual(sent, [id, id]);
});
test("telemetry defaults off and exports only anonymous fields when enabled", async () => {
  const payloads: string[] = [];
  const send: typeof fetch = async (_, options) => {
    payloads.push(String(options?.body));
    return new Response();
  };
  await observe(settings, "test", 200, true, send);
  assert.equal(payloads.length, 0);
  await observe(
    {
      ...settings,
      axiom: { key: "fixture", dataset: "local" },
      posthog: { key: "demo", host: "https://eu.i.posthog.com" },
    },
    "test",
    200,
    true,
    send,
  );
  assert.equal(payloads.length, 2);
  for (const payload of payloads)
    assert.doesNotMatch(payload, /email|cookie|password|token|fixture/);
});

test("disabled services stay private, browser assets contain no runtime secrets", async (t) => {
  const app = server(Fastify(httpOptions), pool, settings);
  t.after(() => app.close());
  const headers = { host: new URL(settings.origin).host };
  const webhook = api(Fastify(httpOptions), pool, settings);
  t.after(() => webhook.close());
  const hook = await webhook.inject({
    method: "POST",
    url: "/webhooks/stripe",
    headers,
    payload: {},
  });
  assert.equal(hook.statusCode, 503);
  for (const url of ["/login", "/signup", "/client.js", "/style.css", "/mark.svg"]) {
    const res = await app.inject({ headers, url });
    assert.equal(res.statusCode, 200);
    for (const value of [
      settings.secret,
      settings.db,
      "NEXT_PUBLIC_AXIOM_TOKEN",
      "STRIPE_SECRET_KEY",
    ])
      assert.equal(res.body.includes(value), false);
  }
  for (const url of ["/.env", "/dist/config.js", "/src/config.ts", "/api/auth/get-session"])
    assert.equal((await app.inject({ headers, url })).statusCode, 404);
  for (const url of [
    ...product.navigation.map((item) => item.href),
    "/dashboard/settings",
    "/dashboard/billing",
  ]) {
    const privatePage = await app.inject({ headers, url });
    assert.equal(privatePage.headers.location, "/login?notice=expired", url);
    assert.match(String(privatePage.headers["cache-control"]), /no-store/);
  }
});

test("an alternative mail transport receives the same envelope without a Resend key", async () => {
  const id = randomUUID();
  const recipient = "local@example.org";
  await pool.query(
    "INSERT INTO mail(id,recipient,link,subject,capture) VALUES($1,$2,$3,'Verify',false)",
    [id, recipient, `${settings.origin}/verify?token=${id}`],
  );
  const delivered: string[] = [];
  const result = await deliver(pool, settings, async (message) => {
    assert.equal(message.to, recipient);
    assert.match(message.html, /Verify/);
    delivered.push(message.id);
  });
  assert.equal(result, true);
  assert.deepEqual(delivered, [id]);
  assert.equal((await pool.query("SELECT id FROM mail WHERE id=$1", [id])).rowCount, 0);
});
