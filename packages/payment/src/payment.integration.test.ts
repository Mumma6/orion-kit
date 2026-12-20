import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import Stripe from "stripe";
import { it, expect } from "vitest";
import { localUrl, withDatabase } from "@workspace/database";
import { users, billing as accounts, stripeEvents } from "@workspace/database/schema";
import { billing } from "./index";

const options = {
  key: "sk_test_" + randomUUID(),
  webhook: "whsec_" + randomUUID(),
  pro: "price_pro",
  enterprise: "price_enterprise",
};
const origin = "https://app.example.org";
const stripe = new Stripe(options.key, { telemetry: false });

function signature(body: string) {
  return stripe.webhooks.generateTestHeaderString({ payload: body, secret: options.webhook });
}

it("serializes competing webhooks, ignores stale payloads, and permits replay after provider failure", async () => {
  const url = localUrl(process.env.TEST_DATABASE_URL, "test");
  const user = randomUUID();
  const customer = "cus_" + user;
  const ids = [randomUUID(), randomUUID(), randomUUID()];
  let calls = 0;
  let status = "active";
  let metadataUser = user;
  let price = options.pro;
  let fail = false;
  const fakeFetch: typeof fetch = (input) => {
    const target = new URL(input instanceof Request ? input.url : input);
    expect(target.pathname).toBe("/v1/subscriptions");
    expect(target.searchParams.get("customer")).toBe(customer);
    calls++;
    if (fail)
      return Promise.resolve(Response.json({ error: { message: "unavailable" } }, { status: 503 }));
    const subscription = {
      id: "sub_synthetic",
      status,
      cancel_at_period_end: false,
      metadata: { userId: metadataUser },
      items: {
        data: [{ price: { id: price }, current_period_end: Math.floor(Date.now() / 1000) + 3600 }],
      },
    };
    return Promise.resolve(
      Response.json({ object: "list", has_more: false, data: [subscription] }),
    );
  };
  const first = JSON.stringify({
    id: ids[0],
    type: "customer.subscription.updated",
    data: { object: { customer, status: "past_due" } },
    created: 20,
  });
  const older = JSON.stringify({
    id: ids[1],
    type: "invoice.paid",
    data: { object: { customer } },
    created: 10,
  });
  const receive = (raw: string) =>
    withDatabase(url, (db) => billing(db, options, fakeFetch).receive(raw, signature(raw)));
  await withDatabase(url, async (db) => {
    try {
      await db.insert(users).values({ id: user, name: "Billing", email: user + "@example.org" });
      await db
        .insert(accounts)
        .values({ userId: user, customerId: customer, customerVerified: true });
      const api = billing(db, options, fakeFetch);
      await expect(api.receive(first, "wrong")).rejects.toMatchObject({ status: 400 });
      await Promise.all([receive(first), receive(first)]);
      expect(calls).toBe(1);
      expect(await api.summary(user)).toMatchObject({ plan: "pro", limit: null, portal: true });
      fail = true;
      await expect(receive(older)).rejects.toThrow();
      expect(
        await db.select().from(stripeEvents).where(inArray(stripeEvents.id, ids)),
      ).toHaveLength(1);
      expect((await api.summary(user)).plan).toBe("pro");
      fail = false;
      status = "canceled";
      await receive(older);
      expect((await api.summary(user)).plan).toBe("free");
      expect(
        await db.select().from(stripeEvents).where(inArray(stripeEvents.id, ids)),
      ).toHaveLength(2);
      await receive(first);
      expect(calls).toBe(3);
      // A migrated billing account remains locked until the owner and price match.
      await db.update(accounts).set({ customerVerified: false }).where(eq(accounts.userId, user));
      status = "active";
      metadataUser = randomUUID();
      await expect(api.reconcile(user)).rejects.toMatchObject({ status: 409 });
      metadataUser = user;
      price = "price_unknown";
      await expect(api.reconcile(user)).rejects.toMatchObject({ status: 409 });
      expect(await api.summary(user)).toMatchObject({ plan: "free", portal: false });
      price = options.enterprise;
      await expect(api.checkout(user, origin, "pro")).rejects.toMatchObject({ status: 409 });
      expect(await api.summary(user)).toMatchObject({
        plan: "enterprise",
        portal: true,
        canCheckout: false,
      });
      expect(await api.reconcile(user)).toBe(1);
      expect(await api.summary(user)).toMatchObject({
        plan: "enterprise",
        portal: true,
        canCheckout: false,
      });
      await expect(db.transaction((tx) => api.guardDeletion(tx, user))).rejects.toMatchObject({
        status: 409,
      });
      const disabled = billing(db, undefined, fakeFetch);
      expect(await disabled.summary(user)).toMatchObject({
        plan: "enterprise",
        enabled: false,
        portal: false,
      });
      await expect(db.transaction((tx) => disabled.guardDeletion(tx, user))).rejects.toMatchObject({
        status: 409,
      });
      status = "canceled";
      await db.transaction((tx) => api.guardDeletion(tx, user));
    } finally {
      await db.delete(stripeEvents).where(inArray(stripeEvents.id, ids));
      await db.delete(users).where(eq(users.id, user));
    }
  });
});

it("creates one checkout, limits portal to its owner and blocks deletion while checkout is open", async () => {
  const url = localUrl(process.env.TEST_DATABASE_URL, "test");
  const user = randomUUID();
  const created: string[] = [];
  const fakeFetch: typeof fetch = (input, init) => {
    const path = new URL(input instanceof Request ? input.url : input).pathname;
    const response = (body: object) => Promise.resolve(Response.json(body));
    if (path === "/v1/subscriptions")
      return response({ object: "list", data: [], has_more: false });
    if (path === "/v1/billing_portal/sessions")
      return response({ url: "https://billing.example.org" });
    if (path === "/v1/checkout/sessions" && init?.method === "GET") {
      const session = {
        mode: "subscription",
        metadata: { userId: user, priceId: options.pro },
        url: "https://checkout.example.org",
        expires_at: Math.floor(Date.now() / 1000) + 1800,
      };
      return response({
        object: "list",
        has_more: false,
        data: created.length === 2 ? [session] : [],
      });
    }
    const key = new Headers(init?.headers).get("idempotency-key");
    if (key) created.push(key);
    if (path === "/v1/customers") return response({ id: "cus_" + user });
    if (path === "/v1/checkout/sessions")
      return response({
        url: "https://checkout.example.org",
        expires_at: Math.floor(Date.now() / 1000) + 1800,
      });
    throw Error("Unexpected request");
  };
  await withDatabase(url, async (db) => {
    try {
      await db.insert(users).values({ id: user, name: "Checkout", email: user + "@example.org" });
      const api = billing(db, options, fakeFetch);
      expect(await api.checkout(user, origin, "pro")).toBe("https://checkout.example.org");
      expect(await api.checkout(user, origin, "pro")).toBe("https://checkout.example.org");
      await expect(api.checkout(user, origin, "enterprise")).rejects.toMatchObject({ status: 409 });
      expect(created).toHaveLength(2);
      const [saved] = await db
        .select({ url: accounts.checkoutUrl })
        .from(accounts)
        .where(eq(accounts.userId, user));
      expect(saved?.url).toBeNull();
      await expect(api.portal(randomUUID(), origin)).rejects.toMatchObject({ status: 409 });
      expect(await api.portal(user, origin)).toBe("https://billing.example.org");
      await expect(db.transaction((tx) => api.guardDeletion(tx, user))).rejects.toMatchObject({
        status: 409,
      });
    } finally {
      await db.delete(users).where(eq(users.id, user));
    }
  });
});
