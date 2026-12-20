import { SessionBoundary } from "../../../features/session/workspace";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { BillingDetails } from "../../../features/billing/details";
import { billingOptions } from "../../../features/billing/queries";
import { requireSession } from "../../../features/session/server";

export const metadata = { title: "Billing" };

export default async function Billing({
  searchParams,
}: {
  searchParams: Promise<{ returned?: string }>;
}) {
  const { viewer, api } = await requireSession();
  const cache = new QueryClient();
  await cache.prefetchQuery(billingOptions(api, viewer.id));
  const { returned } = await searchParams;
  return (
    <SessionBoundary actor={viewer.id}>
      <HydrationBoundary state={dehydrate(cache)}>
        <BillingDetails returned={returned === "1"} />
      </HydrationBoundary>
    </SessionBoundary>
  );
}
