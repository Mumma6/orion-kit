# Billing

With Stripe disabled there are no provider calls. The free plan allows ten tasks. Paid plans allow unlimited tasks. Set names and limits in `packages/types/src/plans.ts`. Keep prices in Stripe and map distinct recurring price IDs on the server. Both paid tiers currently have the same task allowance.

## Local verification

Run `pnpm test:db` for signed fixtures against a real local database with SDK calls stubbed. For optional sandbox testing configure the five Stripe variables in [Operations](/docs/operations) and use only a Stripe test account. Forward sandbox events with

```sh
stripe listen --forward-to http://127.0.0.1:3002/webhooks/stripe
```

Set the signing secret from this listener. Restart the app and API. Enable the billing portal in Stripe and restrict changes to the mapped prices. Subscribe to checkout.session.completed, customer.subscription.created, updated and deleted, invoice.paid and invoice.payment_failed. Use the full customer.subscription prefix for each subscription event. Test delivery, replay and cancellation before switching modes.

## Delivery and recovery

The [Stripe SDK](https://docs.stripe.com/webhooks) checks the unparsed request body. Each relevant event inserts a unique receipt. A concurrent duplicate waits on the same unique key. After commit it finds the receipt and returns without a second change. A failure rolls back both the receipt and the change so Stripe can retry.

For a new receipt the handler locks the mapped billing row and reads the [current subscriptions](https://docs.stripe.com/api/subscriptions/list) for that customer. Old payloads cannot replay a former plan. No customer mapping means no grant. A checkout return URL grants nothing. Repair missed deliveries with `pnpm billing:sync`. Investigate unknown prices, multiple live subscriptions or more than 100 historical subscriptions before retrying. This kit expects one subscription and one item per customer.

Only active and trialing subscriptions with an unexpired period qualify. Scheduled cancellation keeps access until the period ends. Renewal advances that date. Past due, unpaid, expired and cancelled subscriptions lose paid access immediately with no extra grace. Existing tasks remain editable above quota. New creates stop until usage falls below the limit. End billing before deleting an account. Deletion checks the provider again and blocks while a checkout is open. It leaves Stripe’s records with Stripe.
