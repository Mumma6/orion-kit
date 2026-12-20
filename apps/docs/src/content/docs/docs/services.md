---
title: Accounts, email and billing
description: Trace a verified session, deliver an account email and reconcile a subscription using the API and independent workers.
---

## Trace a sign-in

1. Open [Sign up](http://127.0.0.1:3001/signup) locally with a synthetic address. Follow the link in the [local inbox](http://127.0.0.1:3001/mail). Opening the page only displays a form. Confirming it sends a POST to `/api/auth/verify`. Sign in separately.
2. In the network panel, inspect `POST /api/auth/sign-in`. The dashboard's [Next.js rewrite](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites) forwards the request to `apps/api`. The browser sees the dashboard origin. The response sets an HttpOnly, SameSite=Lax cookie for that host. Hosted HTTPS adds Secure. The JSON body contains only `{ "ok": true }`.
3. Reload `/dashboard/tasks`. The server component sends the incoming cookie directly to the configured API. `apps/api/http/route.ts` uses `identity(db, settings).session(headers)` to resolve the verified user. It rejects writes with an unexpected Origin and checks the expected actor against the session. The actor header detects an account change across tabs. Authorization comes from the session and database ownership checks.
4. Sign out and reload. The database session has been revoked. Sessions have a fixed seven-day lifetime. There is no client-side bearer token or cached session snapshot to revoke separately.

The API exposes selected [Better Auth](https://better-auth.com/docs/concepts/cookies) operations through `packages/auth`. Its Drizzle adapter uses the same database as Tasks. To introduce another login method, configure the provider in `packages/auth/src/provider.ts` and add a narrow operation with its own validated contract, origin policy and tests.

**Recovery and deletion.** A failed signup email records `VERIFICATION_MAIL_FAILED` privately. Ask users to sign in again to resend the link. A failed recovery email emits only the request ID and `RECOVERY_MAIL_FAILED`. The user receives the same generic response for an unknown account. Slow provider calls can still affect response times. Verification and reset links expire in one hour. Correct credentials for an unverified account trigger another confirmation when mail is enabled. Password reset consumes the token once and revokes existing sessions. Migrated bcrypt credentials remain readable until a password reset replaces the hash. Account deletion checks the current password and locks the user and session before checking billing. Open checkout, unresolved billing ownership or a subscription still in effect blocks deletion. Successful deletion removes local account data, including sessions, credentials, preferences and tasks. External billing records remain subject to the provider's retention policy.

### Check the deployment boundary

Set `API_URL` in the dashboard build and `APP_URL` in the API to exact HTTPS origins without a trailing slash. The API also needs `APP_ENV`, `DATABASE_URL` and a private, randomly generated `AUTH_SECRET` of at least 32 characters. Keep environments isolated. PR previews omit the rewrite and reject private API calls. For an authenticated rehearsal, use a separate staging pair and database.

Check login, hard refresh, sign-out, reset and deletion in the deployed browser. Verify that every Set-Cookie header survives the rewrite, the cookie domain is host-only, the inbox is inaccessible and writes from another origin fail. Local tests check cookie attributes and revocation. They cannot establish production TLS, hosting protection or custom-domain behavior.

## Deliver an account email

| API configuration                                         | Behavior                                                                                                                                                                       |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `MAIL_MODE=capture`                                       | Local and test only. `/api/auth/inbox` exposes up to 30 captured links from the last hour. Use a private loopback server and synthetic addresses.                              |
| `MAIL_MODE=disabled`                                      | Hosted default. Signup and password recovery return 503. Previously verified users can still sign in. Configure Resend before upgrading accounts that still need verification. |
| `MAIL_MODE=resend`                                        | Set `RESEND_API_KEY` and `MAIL_FROM`, a sender address on a verified Resend domain. The request awaits the Resend SDK when Trigger is unconfigured.                            |
| Resend plus `TRIGGER_PROJECT_ID` and `TRIGGER_SECRET_KEY` | The API stores pending mail, then triggers the background task. Configure both Trigger values for the same project and environment.                                            |

The signup and recovery pages check `GET /api/auth/delivery` without sending an address. The response has just one field, `delivery`. A `resend.dev` sender is `restricted` to the [Resend account owner](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain). A missing or invalid mail setup is `disabled`. A `configured` result means the transport passed local checks. Confirm delivery and domain verification separately. Local capture counts as configured.

The API reports a misconfigured optional provider by name and request ID on the server. Incomplete mail settings disable signup and recovery. Invalid Stripe settings disable payment actions. Verified sessions and task access remain available. Database, origin and authentication settings stay mandatory. Setup scripts and the worker still reject invalid settings.

Edit the shared layout in `packages/email/src/layout.tsx` and the typed templates in `src/templates`. Run the export from the repository root. Open `packages/email/dist/preview/verify.html` and `reset.html` in a browser. Repeat after changing a template. Preview props contain no real token.

```sh
pnpm --filter @workspace/email exec email export --dir src/templates --outDir dist/preview
```

### Follow a background delivery

`packages/jobs/trigger/account-email.ts` defines a [Trigger.dev task](https://trigger.dev/docs/tasks/overview) with a strict UUID payload. Only the mail ID enters the job queue. The worker fetches an unexpired, non-capture row, renders its React Email template and sends it through Resend. Treat the mail table as sensitive because pending links contain tokens.

Trigger deduplicates calls for an hour. Each retry uses the same [Resend idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys). If a worker crashes after provider acceptance, replay can finish deleting the row without issuing a second message. Provider acceptance does not guarantee inbox delivery. Check bounces separately in Resend.

- Delivery errors trigger up to five total attempts with backoff in deployed environments. The final failure logs the mail ID. Check the failed run and request a new link if the old one expired.
- The [scheduled task](https://trigger.dev/docs/tasks/scheduled) runs every five minutes in staging and production. It prunes expired records and dispatches up to 50 messages older than two minutes that have never been attempted. Trigger owns retries after the first attempt.
- An initial dispatch failure can leave an account and pending mail behind. Verify the provider settings, then retry sign-in to request confirmation. Without a deployed worker schedule, arrange periodic cleanup of expired rows. Expiration checks still apply.

For a real development worker, supply its environment explicitly in the shell, authenticate to an isolated Trigger project and use the [Trigger.dev 4.9.10 development CLI](https://trigger.dev/docs/cli-dev-commands) from `packages/jobs`. The CLI contacts Trigger. Use a controlled recipient for real email. Configure the worker with `APP_ENV`, the matching `DATABASE_URL`, `MAIL_MODE=resend`, `RESEND_API_KEY` and `MAIL_FROM`. Set `TRIGGER_PROJECT_ID` for the CLI and use matching environment credentials for dispatch. Deploy the worker separately from the API. Retries are disabled in local CLI development.

## Reconcile a subscription

Enable `STRIPE_ENABLED=true` on the API. Supply `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO` and `STRIPE_PRICE_ENTERPRISE`. Configure two distinct recurring prices and enable the customer portal in the same Stripe account. Use test-mode credentials outside production. Production requires a live key.

1. Choose a plan on `/dashboard/billing`. `packages/payment/src/checkout.ts` locks the owner and billing row. The server maps the plan to a price ID. An open session for the same account and price can be resumed. A conflicting checkout is blocked. New sessions expire after about 32 minutes.
2. Stripe returns to `/dashboard/billing?returned=1`. The return URL grants no access. Portal and cancellation return to `/dashboard/billing`. Portal access requires a verified customer mapping.
3. Register `POST /webhooks/stripe` on the independent API origin. Subscribe to subscription creation, updates and deletion, checkout completion and expiry, invoice payment and payment failure. Verify [Stripe signatures](https://docs.stripe.com/webhooks) against the original body. Keep endpoint secrets separate across environments.
4. `webhooks.ts` inserts a unique event receipt and refreshes the customer's current subscriptions in one transaction. Duplicate event IDs stop at the receipt. An older event still fetches current Stripe state under the customer lock. A failed refresh rolls back the receipt so Stripe can retry.
5. `packages/contracts/src/billing.ts` derives access from a verified customer, an active or trialing subscription and an unexpired paid period. A scheduled cancellation preserves access until that period ends. The free plan allows ten tasks. Paid plans have no task cap. Disabling Stripe prevents new payment actions while existing verified entitlements remain valid until expiry.

### Repair a mismatch

`pnpm billing:sync` contacts Stripe and updates the configured database. Pass a local user ID as an argument to reconcile one account. Inspect the target environment first. Each customer commits separately and a failure stops the run. With Stripe disabled the command exits unsuccessfully before contacting the provider.

An imported subscription needs `metadata.userId` matching the local owner. Confirm the mapping against trusted billing records before correcting it. The starter handles one current subscription with one recurring item per customer. Multiple open subscriptions, more than 100 historical results, unknown active prices or conflicting ownership require operator review. The previous snapshot remains in place on failure. Correct the data, rerun sync and refresh Billing.

## Verify the boundaries locally

After local setup, exercise the adapters against `orion_test`.

```sh
pnpm exec vitest run --project unit --project integration packages/auth packages/email packages/jobs packages/payment
```

These tests use PostgreSQL, Better Auth, rendered templates and Stripe's signature helper. They replace outbound Resend, Trigger and Stripe calls at the transport boundary. Real delivery, worker scheduling, hosted checkout, portal configuration and provider webhook routing still require an isolated provider environment.
