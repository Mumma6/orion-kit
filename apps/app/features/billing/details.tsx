"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { checkoutInput, plans, type BillingSummary, type Plan } from "@workspace/contracts/billing";
import { Button } from "@workspace/ui/button";
import { ArrowUpRight, Info, RefreshCw } from "lucide-react";
import { requestMessage } from "../session/message";
import { useWorkspace } from "../session/workspace";
import { billingOptions } from "./queries";

export function BillingDetails({ returned }: { returned: boolean }) {
  const { api, viewer } = useWorkspace();
  const { data, error, refetch, isFetching } = useQuery(billingOptions(api, viewer.id));
  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title">Billing</h1>
        <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>
          <RefreshCw /> {isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      </header>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {requestMessage(error)}
        </p>
      )}
      {!data && !error && (
        <p role="status" className="panel p-6 motion-safe:animate-pulse">
          Loading plan…
        </p>
      )}
      {data && (
        <>
          {returned && data.enabled && (
            <p role="status" className="rounded-xl bg-accent p-4 text-sm text-accent-foreground">
              Just finished checkout? Your plan updates once payment is confirmed. Refresh in a
              moment to check for changes.
            </p>
          )}
          <section className="stellar rounded-3xl p-6 sm:p-8">
            <p className="text-xs tracking-widest text-violet-100 uppercase">Current plan</p>
            <h2 className="progress-title">{plans[data.plan].name}</h2>
            <p className="mt-2 text-sm text-violet-100">
              {data.limit === null ? "Unlimited tasks" : `Up to ${data.limit} tasks`}
            </p>
          </section>
          {data.status && (
            <section className="panel grid gap-2 p-6">
              <h2 className="section-title">Subscription</h2>
              <p className="capitalize">{data.status.replaceAll("_", " ")}</p>
              {data.periodEnd && (
                <p className="text-sm text-muted-foreground">
                  {data.cancelAtEnd ? "Scheduled cancellation" : "Billing period end"}{" "}
                  <time dateTime={data.periodEnd}>
                    {new Intl.DateTimeFormat("en-US", {
                      timeZone: viewer.timezone,
                      dateStyle: "long",
                    }).format(new Date(data.periodEnd))}
                  </time>
                </p>
              )}
            </section>
          )}
          {data.enabled ? (
            <BillingActions summary={data} />
          ) : (
            <div className="panel flex items-start gap-3 p-5">
              <Info className="size-5 shrink-0 text-accent-foreground" />
              <div>
                <p className="font-semibold">Payments are disabled</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Checkout and subscription changes are unavailable in this environment.
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function BillingActions({ summary }: { summary: BillingSummary }) {
  const { api, viewer, queryClient } = useWorkspace();
  const open = useMutation({
    mutationFn: (target: Exclude<Plan, "free"> | "portal") =>
      target === "portal" ? api.billing.portal() : api.billing.checkout(target),
    onError: () =>
      queryClient.invalidateQueries({ queryKey: billingOptions(api, viewer.id).queryKey }),
    onSuccess: ({ url }) => window.location.assign(url),
  });
  return (
    <section className="panel grid gap-4 p-5 sm:p-7">
      <h2 className="section-title">Manage billing</h2>
      {summary.portal && (
        <Button
          variant="outline"
          className="justify-self-start"
          disabled={open.isPending}
          onClick={() => open.mutate("portal")}
        >
          Open billing portal <ArrowUpRight />
        </Button>
      )}
      {!summary.canCheckout && (
        <p>
          {summary.portal
            ? "Manage your existing subscription in the portal."
            : "Contact support to confirm subscription ownership."}
        </p>
      )}
      {summary.canCheckout && (
        <>
          <p className="max-w-lg text-sm text-muted-foreground">
            Both paid plans include unlimited tasks. Review pricing and renewal terms in Stripe
            before subscribing.
          </p>
          <div className="flex flex-wrap gap-3">
            {checkoutInput.shape.plan.options.map((plan) => (
              <Button key={plan} disabled={open.isPending} onClick={() => open.mutate(plan)}>
                Review {plans[plan].name} <ArrowUpRight />
              </Button>
            ))}
          </div>
        </>
      )}
      {open.isPending && (
        <p role="status" className="text-sm">
          Opening Stripe…
        </p>
      )}
      {open.error && (
        <p role="alert" className="text-sm text-danger">
          {requestMessage(open.error)}
        </p>
      )}
    </section>
  );
}
