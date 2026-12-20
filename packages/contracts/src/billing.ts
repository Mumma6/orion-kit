import { z } from "zod";
export const plans = {
  free: { name: "Free", limit: 10 },
  pro: { name: "Pro", limit: Infinity },
  enterprise: { name: "Enterprise", limit: Infinity },
};
export type Plan = keyof typeof plans;
export const checkoutInput = z.strictObject({ plan: z.enum(["pro", "enterprise"]) });
export const billingSummary = z.strictObject({
  plan: z.enum(["free", "pro", "enterprise"]),
  limit: z.int().positive().nullable(),
  status: z.string().nullable(),
  periodEnd: z.iso.datetime().nullable(),
  cancelAtEnd: z.boolean(),
  portal: z.boolean(),
  canCheckout: z.boolean(),
  enabled: z.boolean(),
});
export type BillingSummary = z.infer<typeof billingSummary>;
type Subscription = {
  plan: Plan;
  status: string | null;
  periodEnd: Date | null;
  customerVerified: boolean;
};
export function entitlement(row: Subscription | undefined, now = new Date()): Plan {
  if (!row?.customerVerified || !row.periodEnd || row.periodEnd <= now) return "free";
  return row.status === "active" || row.status === "trialing" ? row.plan : "free";
}
