import { eq } from "drizzle-orm";
import { billing, users } from "@workspace/database/schema";
import type { Database } from "@workspace/database";
import { problem } from "@workspace/contracts/errors";
import { closed, refresh, type PaidPlan, type Provider } from "./subscriptions";

async function checkoutSession(
  { sdk, options }: Provider,
  customer: string,
  user: string,
  plan: PaidPlan,
  back: string,
  pending: boolean,
) {
  // A previous response may have been lost. Only resume a session for this user and price.
  const { data } = await sdk.checkout.sessions.list({ customer, status: "open", limit: 2 });
  const price = options[plan];
  if (pending || data.length) {
    const session = data[0];
    if (
      data.length === 1 &&
      session?.mode === "subscription" &&
      session.metadata?.userId === user &&
      session.metadata.priceId === price
    )
      return session;
    throw problem(409, "A checkout is already open. Finish it or wait for it to expire.");
  }

  // Keep the entire request stable when retrying with the same idempotency key.
  const minute = Math.floor(Date.now() / 60_000);
  return sdk.checkout.sessions.create(
    {
      mode: "subscription",
      metadata: { userId: user, priceId: price },
      subscription_data: { metadata: { userId: user } },
      customer,
      success_url: `${back}?returned=1`,
      cancel_url: back,
      expires_at: (minute + 32) * 60,
      line_items: [{ price, quantity: 1 }],
    },
    { idempotencyKey: `checkout-${customer}-${plan}-${minute}` },
  );
}

export async function checkout(
  db: Database,
  provider: Provider,
  user: string,
  origin: string,
  plan: PaidPlan,
) {
  const { sdk } = provider;
  const back = `${origin}/dashboard/billing`;
  const url = await db.transaction(async (tx) => {
    const [owner] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, user))
      .for("update");
    if (!owner) throw problem(401, "Sign in again.");
    await tx.insert(billing).values({ userId: user }).onConflictDoNothing();
    const [row] = await tx.select().from(billing).where(eq(billing.userId, user)).for("update");
    if (!row) throw problem(409, "Unable to start checkout.");
    if (row.customerId) {
      const current = await refresh(tx, provider, row.customerId);
      if (!current || !closed(current.status)) return null; // Commit the reconciled snapshot before reporting the conflict.
    }
    const customer =
      row.customerId ??
      (
        await sdk.customers.create(
          { metadata: { userId: user } },
          { idempotencyKey: `customer-${user}` },
        )
      ).id;
    const pending = Boolean(row.checkoutUntil && row.checkoutUntil > new Date());
    const session = await checkoutSession(provider, customer, user, plan, back, pending);
    if (!session.url) throw problem(503, "No checkout URL returned.");
    await tx
      .update(billing)
      .set({
        customerId: customer,
        customerVerified: true,
        checkoutUrl: null,
        checkoutUntil: new Date(session.expires_at * 1000),
      })
      .where(eq(billing.userId, user));
    return session.url;
  });
  if (url === null) throw problem(409, "Manage your existing subscription in the portal.");
  return url;
}

export async function portal(db: Database, { sdk }: Provider, user: string, origin: string) {
  const [row] = await db
    .select({ id: billing.customerId, verified: billing.customerVerified })
    .from(billing)
    .where(eq(billing.userId, user));
  if (!row?.id || !row.verified) throw problem(409, "No verified billing account.");
  const result = await sdk.billingPortal.sessions.create({
    customer: row.id,
    return_url: `${origin}/dashboard/billing`,
  });
  return result.url;
}
