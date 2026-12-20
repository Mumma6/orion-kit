import Stripe from "stripe";
import type { Pool, PoolClient } from "pg";
import type { Config } from "@workspace/config/server";
import { Problem, transaction } from "@workspace/database";
import { membership, paid } from "./plans.js";

type Keys = NonNullable<Config["stripe"]>;
export function provider(keys: Keys) {
  return {
    keys,
    sdk: new Stripe(keys.key, { timeout: 3500, maxNetworkRetries: 1, telemetry: false }),
  };
}
export type Provider = ReturnType<typeof provider>;
export const closed = (status: string | null) =>
  !status || ["canceled", "incomplete_expired"].includes(status);

async function refresh(db: PoolClient, service: Provider, customer: string) {
  const owner = await db.query(
    "SELECT user_id,customer_verified FROM billing WHERE customer_id=$1 FOR UPDATE",
    [customer],
  );
  if (!owner.rowCount) return;
  // Read the current customer state under the same lock for webhooks and repairs.
  const { data, has_more } = await service.sdk.subscriptions.list({
    customer,
    status: "all",
    limit: 100,
  });
  const open = data.filter((s) => !closed(s.status));
  if (has_more || open.length > 1)
    throw new Problem(409, "Reconcile the subscriptions in Stripe before retrying.");
  const subscription = open[0] ?? data[0];
  const actor = owner.rows[0];
  if (!actor.customer_verified && subscription?.metadata.userId !== actor.user_id)
    throw new Problem(409, "Verify the imported subscription owner before enabling billing.");
  if (!subscription) {
    await db.query(
      "UPDATE billing SET plan='free',status='canceled',cancel_at_end=false WHERE customer_id=$1",
      [customer],
    );
    return;
  }
  const item = subscription.items.data[0];
  const price = item?.price.id;
  const plan = paid.options.find((key) => service.keys[key] === price);
  if (!item || subscription.items.data.length !== 1 || (!plan && !closed(subscription.status)))
    throw new Problem(409, "Check the configured Stripe price mapping.");
  await db.query(
    `UPDATE billing SET customer_verified=true,plan=$2,subscription_id=$3,status=$4,price_id=$5,
 period_end=to_timestamp($6),cancel_at_end=$7,checkout_url=NULL,checkout_until=NULL WHERE customer_id=$1`,
    [
      customer,
      plan ?? "free",
      subscription.id,
      subscription.status,
      price,
      item.current_period_end,
      subscription.cancel_at_period_end,
    ],
  );
}
export async function receive(pool: Pool, service: Provider, raw: Buffer, signature: string) {
  let event: Stripe.Event;
  try {
    event = service.sdk.webhooks.constructEvent(raw, signature, service.keys.webhook);
  } catch {
    throw new Problem(400, "Invalid webhook signature.");
  }
  const object = event.data.object;
  if (
    !("customer" in object) ||
    !["customer.subscription.", "checkout.session.", "invoice."].some((p) =>
      event.type.startsWith(p),
    )
  )
    return;
  const customer = typeof object.customer === "string" ? object.customer : object.customer?.id;
  if (!customer) return;
  await transaction(pool, async (db) => {
    const receipt = await db.query(
      "INSERT INTO stripe_events(id,kind) VALUES($1,$2) ON CONFLICT DO NOTHING",
      [event.id, event.type],
    );
    if (receipt.rowCount) await refresh(db, service, customer);
  });
}
export async function reconcile(pool: Pool, service: Provider) {
  const customers = await pool.query<{ customer_id: string }>(
    "SELECT customer_id FROM billing WHERE customer_id IS NOT NULL",
  );
  for (const row of customers.rows)
    await transaction(pool, (db) => refresh(db, service, row.customer_id));
}
export async function checkout(
  pool: Pool,
  service: Provider,
  user: string,
  origin: string,
  requested: unknown,
) {
  const plan = paid.parse(requested);
  const back = `${origin}/dashboard/billing`;
  return transaction(pool, async (db) => {
    await db.query("INSERT INTO billing(user_id) VALUES($1) ON CONFLICT DO NOTHING", [user]);
    const row = await db.query(
      "SELECT customer_id,checkout_url,checkout_until FROM billing WHERE user_id=$1 FOR UPDATE",
      [user],
    );
    const { customer_id, checkout_url, checkout_until } = row.rows[0];
    const customer: string =
      customer_id ??
      (
        await service.sdk.customers.create(
          { metadata: { userId: user } },
          { idempotencyKey: `customer-${user}` },
        )
      ).id;
    if (!customer_id)
      await db.query("UPDATE billing SET customer_verified=true,customer_id=$2 WHERE user_id=$1", [
        user,
        customer,
      ]);
    else {
      await refresh(db, service, customer);
      if (!closed((await membership(db, user)).status))
        throw new Problem(409, "Manage your existing subscription in the portal.");
      if (checkout_until > new Date())
        throw new Problem(
          409,
          checkout_url
            ? "A checkout is already open. Resume it from Billing."
            : "Please wait for checkout to expire.",
        );
    }
    const session = await service.sdk.checkout.sessions.create(
      {
        mode: "subscription",
        subscription_data: { metadata: { userId: user } },
        customer,
        success_url: `${back}?returned=1`,
        cancel_url: back,
        line_items: [{ price: service.keys[plan], quantity: 1 }],
      },
      { idempotencyKey: `start-${customer}-${plan}-${Math.floor(Date.now() / 60000)}` },
    );
    if (!session.url) throw new Problem(502, "Checkout unavailable. Please try again.");
    await db.query(
      "UPDATE billing SET checkout_url=$2,checkout_until=to_timestamp($3) WHERE user_id=$1",
      [user, session.url, session.expires_at],
    );
    return session.url;
  });
}
export async function portal(pool: Pool, service: Provider, user: string, origin: string) {
  const { customer_id, customer_verified } = await membership(pool, user);
  if (!customer_verified || !customer_id) throw new Problem(409, "No billing account yet.");
  return (
    await service.sdk.billingPortal.sessions.create({
      customer: customer_id,
      return_url: `${origin}/dashboard/billing`,
    })
  ).url;
}
export async function guardDeletion(db: PoolClient, service: Provider | undefined, user: string) {
  await db.query("SELECT user_id,customer_verified FROM billing WHERE user_id=$1 FOR UPDATE", [
    user,
  ]);
  const current = await membership(db, user);
  if (current.checkout_until && current.checkout_until > new Date())
    throw new Problem(409, "Wait for your open checkout to expire.");
  if (current.customer_id) {
    if (!service)
      throw new Problem(409, "Enable Stripe to confirm cancellation before deleting your account.");
    await refresh(db, service, current.customer_id);
  }
  if (!closed((await membership(db, user)).status))
    throw new Problem(409, "End your subscription before deleting your account.");
}
