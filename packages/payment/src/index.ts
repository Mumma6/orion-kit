import Stripe from "stripe";
import { and, eq, isNotNull } from "drizzle-orm";
import { entitlement, plans, type BillingSummary } from "@workspace/contracts/billing";
import { problem } from "@workspace/contracts/errors";
import type { Database, Transaction } from "@workspace/database";
import { billing as accounts } from "@workspace/database/schema";
import { closed, guardDeletion, refresh, type PaidPlan, type StripeOptions } from "./subscriptions";
import { receive } from "./webhooks";
import { checkout, portal } from "./checkout";

export type { StripeOptions };

export function billing(db: Database, options: StripeOptions | undefined, request?: typeof fetch) {
  const provider = options
    ? {
        options,
        sdk: new Stripe(options.key, {
          timeout: 3500,
          maxNetworkRetries: 0,
          telemetry: false,
          httpClient: Stripe.createFetchHttpClient(request),
        }),
      }
    : undefined;
  function configured() {
    if (!provider) throw problem(503, "Payments are disabled.");
    return provider;
  }
  async function summary(user: string): Promise<BillingSummary> {
    const [row] = await db.select().from(accounts).where(eq(accounts.userId, user));
    const plan = entitlement(row);
    const { limit } = plans[plan];
    return {
      plan,
      limit: Number.isFinite(limit) ? limit : null,
      status: row?.status ?? null,
      periodEnd: row?.periodEnd?.toISOString() ?? null,
      cancelAtEnd: row?.cancelAtEnd ?? false,
      portal: Boolean(provider && row?.customerVerified && row.customerId),
      enabled: Boolean(provider),
      canCheckout: Boolean(provider && closed(row?.status ?? null)),
    };
  }
  async function reconcile(user?: string) {
    const stripe = configured();
    const rows = await db
      .select({ id: accounts.customerId })
      .from(accounts)
      .where(
        and(
          isNotNull(accounts.customerId),
          user === undefined ? undefined : eq(accounts.userId, user),
        ),
      )
      .orderBy(accounts.userId);
    if (user !== undefined && !rows.length) throw problem(404, "Unknown billing account.");
    for (const { id } of rows) if (id) await db.transaction((tx) => refresh(tx, stripe, id));
    return rows.length;
  }
  return {
    summary,
    reconcile,
    checkout: (user: string, origin: string, plan: PaidPlan) =>
      checkout(db, configured(), user, origin, plan),
    portal: (user: string, origin: string) => portal(db, configured(), user, origin),
    receive: (raw: string, signature: string) => receive(db, configured(), raw, signature),
    guardDeletion: (tx: Transaction, user: string) => guardDeletion(tx, provider, user),
  };
}
