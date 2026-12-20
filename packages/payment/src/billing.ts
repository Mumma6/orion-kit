import type { Pool, PoolClient } from "pg";
import type { ApiConfig } from "@workspace/config/server";
import type { z } from "zod";
import type { paid } from "./plans.js";
import * as stripe from "./stripe.js";

// Consumers know the operations, never the Stripe SDK or provider credentials.
export interface Billing {
  enabled: boolean;
  checkout(user: string, origin: string, plan: z.infer<typeof paid>): Promise<string>;
  portal(user: string, origin: string): Promise<string>;
  guardDeletion(db: PoolClient, user: string): Promise<void>;
  receive(raw: Buffer, signature: string): Promise<void>;
  reconcile(): Promise<void>;
}

export function billing(
  pool: Pool,
  config: ApiConfig,
  service = config.stripe ? stripe.provider(config.stripe) : undefined,
): Billing {
  const requireProvider = () => {
    if (!service) throw new Error("Billing has not been configured");
    return service;
  };
  return {
    enabled: Boolean(service),
    checkout: (user, origin, plan) => stripe.checkout(pool, requireProvider(), user, origin, plan),
    portal: (user, origin) => stripe.portal(pool, requireProvider(), user, origin),
    guardDeletion: (db, user) => stripe.guardDeletion(db, service, user),
    receive: (raw, signature) => stripe.receive(pool, requireProvider(), raw, signature),
    reconcile: () => stripe.reconcile(pool, requireProvider()),
  };
}
