import type Stripe from "stripe";
import type { Database } from "@workspace/database";
import { stripeEvents } from "@workspace/database/schema";
import { problem } from "@workspace/contracts/errors";
import { refresh, type Provider } from "./subscriptions";

function authenticate(service: Provider, raw: string, signature: string) {
  try {
    return service.sdk.webhooks.constructEvent(raw, signature, service.options.webhook);
  } catch {
    throw problem(400, "Invalid Stripe signature.");
  }
}

function customerOf(event: Stripe.Event) {
  const prefixes = ["customer.subscription.", "checkout.session.", "invoice."];
  const object = event.data.object;
  if (!prefixes.some((prefix) => event.type.startsWith(prefix)) || !("customer" in object)) return;
  return typeof object.customer === "string" ? object.customer : object.customer?.id;
}

export async function receive(db: Database, service: Provider, raw: string, signature: string) {
  const event = authenticate(service, raw, signature);
  const customer = customerOf(event);
  if (!customer) return;
  await db.transaction(async (tx) => {
    // A concurrent duplicate waits on the unique index. A failed refresh rolls back both writes.
    const [receipt] = await tx
      .insert(stripeEvents)
      .values({ id: event.id, kind: event.type })
      .onConflictDoNothing()
      .returning({ id: stripeEvents.id });
    if (receipt) await refresh(tx, service, customer);
  });
}
