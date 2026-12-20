import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import type { Transaction } from "@workspace/database";
import { billing } from "@workspace/database/schema";
import { problem } from "@workspace/contracts/errors";
import type { Plan } from "@workspace/contracts/billing";

export type PaidPlan = Exclude<Plan, "free">;
export type StripeOptions = Record<PaidPlan, string> & { key: string; webhook: string };
export type Provider = { sdk: Stripe; options: StripeOptions };
export const closed = (status: string | null) =>
  status === null || status === "canceled" || status === "incomplete_expired";

function snapshot(subscription: Stripe.Subscription, options: StripeOptions) {
  const item = subscription.items.data[0];
  if (!item || subscription.items.has_more || subscription.items.data.length !== 1)
    throw problem(409, "Check the Stripe subscription line items.");
  const priceId = item.price.id;
  const plan: Plan =
    priceId === options.pro ? "pro" : priceId === options.enterprise ? "enterprise" : "free";
  if (plan === "free" && !closed(subscription.status)) throw problem(409, "Unknown Stripe price.");
  return {
    plan,
    subscriptionId: subscription.id,
    status: subscription.status,
    priceId,
    periodEnd: new Date(item.current_period_end * 1000),
    cancelAtEnd: subscription.cancel_at_period_end,
  };
}

// Serialize updates per customer and read current provider state, even for an old event.
export async function refresh(tx: Transaction, { sdk, options }: Provider, customer: string) {
  const [owner] = await tx
    .select()
    .from(billing)
    .where(eq(billing.customerId, customer))
    .for("update");
  if (!owner) return null;
  const { data, has_more } = await sdk.subscriptions.list({ customer, status: "all", limit: 100 });
  const active = data.filter((sub) => !closed(sub.status));
  if (has_more || active.length > 1)
    throw problem(409, "Reconcile conflicting subscriptions in Stripe.");
  const current = active[0] ?? data[0];
  if (
    (current?.metadata.userId || !owner.customerVerified) &&
    current?.metadata.userId !== owner.userId
  )
    throw problem(409, "Verify the imported subscription owner before enabling billing.");
  const fields = current
    ? snapshot(current, options)
    : {
        plan: "free" as const,
        status: "canceled",
        subscriptionId: null,
        priceId: null,
        periodEnd: null,
        cancelAtEnd: false,
      };
  const [updated] = await tx
    .update(billing)
    .set({
      ...fields,
      customerVerified: true,
      ...(active.length ? { checkoutUrl: null, checkoutUntil: null } : {}),
    })
    .where(eq(billing.userId, owner.userId))
    .returning();
  return updated;
}

export async function guardDeletion(tx: Transaction, service: Provider | undefined, user: string) {
  const [row] = await tx.select().from(billing).where(eq(billing.userId, user)).for("update");
  if (!row) return;
  if (row.checkoutUntil && row.checkoutUntil > new Date())
    throw problem(409, "Wait for the current checkout to expire.");
  if (!row.customerId) {
    if (!closed(row.status)) throw problem(409, "Reconcile billing before deleting this account.");
    return;
  }
  if (!service)
    throw problem(409, "Enable Stripe to confirm cancellation before deleting your account.");
  const current = await refresh(tx, service, row.customerId);
  if (!current || !closed(current.status))
    throw problem(409, "End your subscription before deleting this account.");
}
