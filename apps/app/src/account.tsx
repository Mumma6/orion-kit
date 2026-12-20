import { brand } from "@workspace/config/brand";
import { ArrowUpRight } from "lucide-react";
import { Dialog, type Viewer } from "@workspace/ui/layout";
import { type membership, paid, plans } from "@workspace/payment/plans";

export function Settings({
  viewer,
  defaults,
  saved,
}: {
  viewer: Viewer;
  defaults: React.ReactNode;
  saved: boolean;
}) {
  return (
    <>
      <h1>Settings</h1>
      {saved && <p role="status">Changes saved.</p>}
      <section className="box">
        <h2>Profile</h2>
        <p>Signed in as {viewer.email}</p>
        <form method="post" action="/dashboard/settings">
          <label>
            Display name
            <input name="name" required maxLength={255} defaultValue={viewer.name} />
          </label>
          <div className="pair">
            <label>
              Theme
              <select name="theme" defaultValue={viewer.theme}>
                {["system", "light", "dark"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Time zone
              <input
                name="timezone"
                list="zones"
                placeholder="UTC"
                defaultValue={viewer.timezone}
              />
            </label>
            <datalist id="zones">
              {["UTC", ...Intl.supportedValuesOf("timeZone")].map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </div>
          <button type="submit" className="primary">
            Save settings
          </button>
        </form>
      </section>
      {defaults}
      <section className="box">
        <h2>Account access</h2>
        <p>
          <a href="/forgot">Reset password and sign out all devices</a>
        </p>
        <p>Deletion removes your account and workspace. End any subscription first.</p>
        <button className="danger" type="button" data-open="erase">
          Delete account
        </button>
      </section>
      <Dialog id="erase" title="Delete account permanently?">
        <form method="post" action="/dashboard/delete">
          <label>
            Confirm your password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <button type="submit" className="danger">
            Permanently delete account
          </button>
        </form>
      </Dialog>
    </>
  );
}
export function Billing({
  plan,
  enabled,
  returned,
}: {
  plan: Awaited<ReturnType<typeof membership>>;
  enabled: boolean;
  returned: boolean;
}) {
  return (
    <>
      <h1>Billing</h1>
      {returned && (
        <p role="status">
          Checkout returned. Access changes after Stripe confirms your subscription.
        </p>
      )}
      <section className="box">
        <p className="kicker">Current plan</p>
        <h2>{plan.name}</h2>
        <p>
          {Number.isFinite(plan.limit)
            ? `${plan.limit} ${brand.units}`
            : `Unlimited ${brand.units}`}
        </p>
        {plan.status && (
          <p>
            Subscription · {plan.status}
            {plan.period_end &&
              ` · ${plan.cancel_at_end ? "Ends " : "Period end "}${plan.period_end.toISOString().slice(0, 10)}`}
          </p>
        )}
        {enabled && plan.customer_verified && plan.customer_id && (
          <form method="post" action="/dashboard/portal">
            <button type="submit">
              Manage billing <ArrowUpRight />
            </button>
          </form>
        )}
      </section>
      {plan.customer_id && !plan.customer_verified ? (
        <p role="status">Billing is awaiting an ownership check. Contact the administrator.</p>
      ) : !enabled ? (
        <section className="box">
          <h2>Payments are disabled</h2>
          <p>Checkout and the customer portal require Stripe configuration.</p>
          <a href="/docs/billing">Read the setup guide</a>
        </section>
      ) : plan.checkout_until && plan.checkout_until > new Date() ? (
        <a className="btn" href={plan.checkout_url ?? "/dashboard/billing"}>
          Resume checkout
        </a>
      ) : (
        plan.plan === "free" && (
          <div className="pair">
            {paid.options.map((id) => (
              <section className="box" key={id}>
                <h2>{plans[id].name}</h2>
                <p>Unlimited {brand.units}. Review the price and billing period on Stripe.</p>
                <form action="/dashboard/checkout" method="post">
                  <input type="hidden" name="plan" value={id} />
                  <button type="submit">
                    Choose {plans[id].name}
                    <ArrowUpRight />
                  </button>
                </form>
              </section>
            ))}
          </div>
        )
      )}
    </>
  );
}
