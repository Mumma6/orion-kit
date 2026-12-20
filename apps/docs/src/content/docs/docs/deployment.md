---
title: Deploy four projects
description: Configure Vercel projects, credentials and pre-release checks.
---

Create a Vercel project for each app. Set each project root to the directory below and include sources outside the root so workspace exports resolve. Use Node 24 and the checked-in install and build settings. Choose the framework associated with each project. Keep the Git deployment branch under review.

| Root        | Framework | Environment                                               |
| ----------- | --------- | --------------------------------------------------------- |
| `apps/web`  | Next.js   | Optional `APP_URL` and `DOCS_URL` for navigation          |
| `apps/docs` | Astro     | Static `dist` with no credentials                         |
| `apps/app`  | Next.js   | `API_URL` for server requests and the same-origin rewrite |
| `apps/api`  | Next.js   | `APP_ENV`, `APP_URL`, `DATABASE_URL` and `AUTH_SECRET`    |

## Environments

Use exact HTTPS origins without a trailing slash. The app URL is the dashboard host. The API URL must be reachable by the dashboard server. Rebuild when changing domains. Web and docs need no private environment. With no app link the public page points to the repository setup instructions.

**Development** uses loopback and local mail capture. **Pull requests** have `VERCEL_ENV=preview`. The API refuses private requests, analytics are disabled and dashboard authentication is unavailable. Do not copy production secrets into previews. A preview is a rendering and build check. It cannot certify login.

**Staging** needs isolated hosts, a disposable database, its own high-entropy secret of at least 32 characters and test credentials. Use `APP_ENV=staging` outside the Vercel preview and production environments. **Production** on Vercel requires `APP_ENV=production` on the API. Use a pooled Neon URL with `sslmode=require` or `verify-full`. Use a separate direct URL for [authorized migrations](/docs/database/). Do not run migrations at startup or as a preview build step.

## Release sequence

1. Back up, verify restoration and rehearse the additive migrations. Apply separately from deployment.
2. Configure required mail and optional payment services. Verify provider webhooks and worker access. Keep keys on the API or worker only.
3. Check `/health` on the API and open the dashboard. Verify a new user, sign out, test password recovery and confirm the old session no longer works. Test an untrusted origin. Confirm cookies are Secure, HttpOnly and host-only on the dashboard.
4. Connect web and docs. Confirm links and assets on each public alias. Check logs and provider status. In a rollback, revert compatible application versions first. Restore a backup only with writes paused and a reviewed recovery plan.

## Observability

Set both `AXIOM_TOKEN` and `AXIOM_DATASET` for request ID, operation, status and duration. Configure `POSTHOG_KEY` and `POSTHOG_HOST` together using `https://eu.i.posthog.com` or `https://us.i.posthog.com`. The API emits task creation and checkout events with random IDs, without user profiles. Leave the pairs absent to disable them. Configure retention and alert on increased 5xx rates and latency.

Correlate the response `X-Request-Id` with structured logs. Telemetry runs after the response. A failed sink emits a short failure record. Keep URLs with query strings, cookies, mail links, addresses and task text out of provider logs. Monitor failed runs and retries separately in Trigger.dev.
