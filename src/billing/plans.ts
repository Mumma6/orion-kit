import type { Pool, PoolClient } from "pg";
import { z } from "zod";
export const plans = {
  free: { name: "Free", limit: 10 },
  pro: { name: "Pro", limit: Infinity },
  enterprise: { name: "Enterprise", limit: Infinity },
};
export const paid = z.enum(["pro", "enterprise"]);
const state = z.object({
  plan: z.enum(["free", ...paid.options]),
  status: z.string().nullable(),
  period_end: z.date().nullable(),
  cancel_at_end: z.boolean(),
  customer_verified: z.boolean(),
  customer_id: z.string().nullable(),
  checkout_url: z.string().nullable(),
  checkout_until: z.date().nullable(),
});
export function entitled(row: z.infer<typeof state>, now = new Date()) {
  return row.customer_verified &&
    row.period_end &&
    row.period_end > now &&
    (row.status === "active" || row.status === "trialing")
    ? row.plan
    : "free";
}
export async function membership(db: Pool | PoolClient, user: string) {
  const result = await db.query(
    "SELECT plan,status,period_end,cancel_at_end,customer_verified,customer_id,checkout_url,checkout_until FROM billing WHERE user_id=$1",
    [user],
  );
  const row = state.parse(
    result.rows[0] ?? {
      plan: "free",
      status: null,
      period_end: null,
      cancel_at_end: false,
      customer_verified: false,
      customer_id: null,
      checkout_url: null,
      checkout_until: null,
    },
  );
  const plan = entitled(row);
  return { ...row, plan, ...plans[plan] };
}
