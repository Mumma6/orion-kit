# Operations

## Configuration

`APP_ENV` selects local, test, preview or production. Local setup loads .env when APP_ENV is unset. Hosted environments supply everything at runtime. Builds need no secrets and perform no migrations.

| Variable                                  | Purpose                                                                                                                                                                    |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WEB_URL, APP_URL, API_URL, DOCS_URL, PORT | Exact origin without a trailing slash. Local defaults are 3000, 3001, 3002 and 3004 on 127.0.0.1 respectively. Use HTTPS for hosted origins. PORT sets the listening port. |
| DATABASE_URL                              | Dedicated PostgreSQL database. Use verified TLS on hosted connections.                                                                                                     |
| TEST_DATABASE_URL                         | Loopback orion_test only. Never use app data in browser tests.                                                                                                             |
| AUTH_SECRET                               | Unique random value per environment, at least 32 characters. Generate with openssl rand -hex 32.                                                                           |
| MAIL_MODE                                 | capture locally, disabled by default on hosted environments, or resend. Disabled stops signups and recovery.                                                               |
| RESEND_API_KEY, MAIL_FROM                 | Required with resend. Use a verified sending address.                                                                                                                      |
| STRIPE_ENABLED                            | Defaults to false. Set true together with STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_PRO and STRIPE_PRICE_ENTERPRISE. Only test keys outside production.       |
| AXIOM_TOKEN, AXIOM_DATASET                | Set both to forward request ID and HTTP status server-side.                                                                                                                |
| POSTHOG_KEY, POSTHOG_HOST                 | Set both for anonymous landing view events. Use https://us.i.posthog.com or https://eu.i.posthog.com.                                                                      |

Open `/mail` only on your private local machine. Anyone with local access can use the captured verification and reset links. Never expose the local listener through a tunnel. Resetting a password revokes sessions. Cookies expire after seven days. Authentication throttles use five-minute buckets. A reverse proxy shares an IP bucket by default. Configure a trusted proxy policy for your own host before accepting forwarded client IPs.

## Service configuration

For a connected installation set APP_ENV and exact HTTPS origins for hosted services. Use separate hosts. PORT overrides the listening port for a single process. Leave it unset when running the full local stack. Each project uses its own runtime variables.

| Service | Required hosted keys               | Optional              |
| ------- | ---------------------------------- | --------------------- |
| web     | WEB_URL, APP_URL, DOCS_URL         | PostHog, Axiom        |
| app     | APP_URL, AUTH_SECRET, DATABASE_URL | Mail, payments, Axiom |
| api     | API_URL, DATABASE_URL              | Payments, Axiom       |
| docs    | DOCS_URL, APP_URL                  | Axiom                 |

PostgreSQL connections outside loopback require verified TLS. Omit sslmode or use verify-full. Use a least-privilege application role and a separate migration role. Size the pool for the database connection budget across replicas. The app and API each use up to ten connections per process. Configure rate limits at the edge per client, especially behind a shared proxy.

## Release

1. Build on Node 24 with `pnpm install --frozen-lockfile` and `pnpm build`. Deploy each service from the workspace with its built packages, production dependencies, UI assets and docs content. For example, `pnpm --filter app start` starts the workspace server. Run one command per service behind a TLS proxy.
2. Follow [migration and recovery](/docs/migration). Run `pnpm db:migrate` separately with the migration URL in DATABASE_URL. Never migrate at startup. Use additive changes before removing a column used by a previous version.
3. Probe /health on every service. The app and API return 503 without the expected schema. Their /live endpoints check the process independently. Check the signup flow with a synthetic address, confirm cookie scope, replay a signed test webhook and confirm data isolation before serving traffic. Redact cookies and token query strings in proxy logs.

Run `pnpm jobs` from one external scheduler every minute for Resend retries and cleanup. The immediate delivery attempt and worker share a locked queue. Failed messages back off for up to five attempts within one hour. [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys) uses the same message ID on retry. Monitor mail.retry and nonzero exits. Retry billing reconciliation separately. Optional telemetry is best effort. No Trigger.dev project, Vercel Analytics script or automatic cron is installed.

## Package one Node service

After a clean build, run the following from the root with a new output directory.

```sh
pnpm --filter app deploy --prod --legacy ../orion-app
cd ../orion-app
node index.mjs
```

This pnpm command prepares local files only. Substitute web, api or docs and a distinct output directory for each. The app package contains compiled JavaScript and production dependencies. UI assets and guide content are included where needed. Supply runtime variables through the host. Run migrations and scheduled commands from the original workspace. The pinned pnpm version uses --legacy here to package linked workspaces without injecting copies into the development tree. Recheck packaging before upgrading pnpm.

## Standalone public sites on Vercel

Web and docs can start independently on Vercel with [system variables](https://vercel.com/docs/environment-variables/system-environment-variables) enabled. In VERCEL_ENV=production these two services default to APP_ENV=production and use the project's HTTPS domain from VERCEL_PROJECT_PRODUCTION_URL or VERCEL_URL. An explicit WEB_URL or DOCS_URL for the service takes priority. Invalid values still stop startup.

Set DOCS_URL on web to send guide links to the docs host. Without it, web links to the repository setup instructions. Set APP_URL on both public projects when the workspace is ready. Until then, the pages show local setup instructions and omit sign-in links. The workspace and API still require explicit configuration.

Check the live web root, /health, /style.css and both fonts after deployment. Open /docs and check the destination. A completed build only confirms packaging. A function can still fail when handling the first request.

## Previews

Use separate Vercel project roots apps/web, apps/app, apps/api and apps/docs with access to the rest of the monorepo. The [Fastify runtime](https://vercel.com/docs/frameworks/backend/fastify) uses index.mjs in each. Leave framework build and output overrides unset. The install step builds just the selected app and its dependency graph. The same checked JavaScript entry loads compiled services in production and TypeScript sources in development via package imports. Configure the system environment variables to identify preview deployments.

Vercel pull requests automatically use read-only mode. Web and docs render public content. App explains local setup. API reports disabled billing. Neither private service initializes PostgreSQL or accepts writes. Their /health endpoints intentionally return 503 and /live returns 200. No production credentials belong in preview settings.

For full staging use APP_ENV=preview outside the read-only Vercel PR path, a separate database, isolated origins, unique secrets and synthetic users. Use a sandbox email domain and Stripe test mode. Leave telemetry off. Rehearse restore and rollback before any release.
