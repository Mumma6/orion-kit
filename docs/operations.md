# Operations

## Configuration

`APP_ENV` selects local, test, preview or production. Local setup loads .env when APP_ENV is unset. Hosted environments supply everything at runtime. Builds need no secrets and perform no migrations.

| Variable                   | Purpose                                                                                                                                                              |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| APP_URL, PORT              | Exact origin without a trailing slash. Local default http://127.0.0.1:3000. Use HTTPS for hosted origins. PORT sets the listening port.                              |
| DATABASE_URL               | Dedicated PostgreSQL database. Use verified TLS on hosted connections.                                                                                               |
| TEST_DATABASE_URL          | Loopback orion_test only. Never use app data in browser tests.                                                                                                       |
| AUTH_SECRET                | Unique random value per environment, at least 32 characters. Generate with openssl rand -hex 32.                                                                     |
| MAIL_MODE                  | capture locally, disabled by default on hosted environments, or resend. Disabled stops signups and recovery.                                                         |
| RESEND_API_KEY, MAIL_FROM  | Required with resend. Use a verified sending address.                                                                                                                |
| STRIPE_ENABLED             | Defaults to false. Set true together with STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_PRO and STRIPE_PRICE_ENTERPRISE. Only test keys outside production. |
| AXIOM_TOKEN, AXIOM_DATASET | Set both to forward request ID and HTTP status server-side.                                                                                                          |
| POSTHOG_KEY, POSTHOG_HOST  | Set both for anonymous landing view events. Use https://us.i.posthog.com or https://eu.i.posthog.com.                                                                |

Open `/mail` only on your private local machine. Anyone with local access can use the captured verification and reset links. Never expose the local listener through a tunnel. Resetting a password revokes sessions. Cookies expire after seven days. Authentication throttles use five-minute buckets. A reverse proxy shares an IP bucket by default. Configure a trusted proxy policy for your own host before accepting forwarded client IPs.

## Release

Use a fresh database and secrets for every full application preview, synthetic users and a sandbox email domain. Keep telemetry off for previews. Run CI first. Use `pnpm install --frozen-lockfile` and `pnpm build`, then run `pnpm db:migrate` as a separate approved step with the target credentials. Start with `pnpm start` behind a TLS proxy. Ship the repository runtime assets, docs, dist and production dependencies together. Probe `/health`. Exclude local files from images. Configure proxy logs to redact cookies and token query strings.

Run `pnpm jobs` from one external scheduler every minute for Resend retries and cleanup. The immediate delivery attempt and worker share a locked queue. Failed messages back off for up to five attempts within one hour. [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys) uses the same message ID on retry. Monitor mail.retry and nonzero exits. Retry billing reconciliation separately. Optional telemetry is best effort. No Trigger.dev project, Vercel Analytics script or automatic cron is installed.

## Existing Vercel previews

The old apps/web, apps/app, apps/docs and apps/api project roots contain only build configuration. They render the same public React pages and documentation with no database, account forms or outbound service calls. Web and app open the landing page. Docs opens the quick start. API opens the migration guide for callers of the retired API. Each preview is labeled read-only. For private flows use local PostgreSQL and the browser suite. The preview command refuses a Vercel production target. Before production cutover switch to the one configured Node service and retire the four legacy project roots. See [migration steps](/docs/migration).

Run `pnpm build:preview web` to inspect the generated files in apps/web/dist. The other targets accept app, docs and api. New templates using a single hosting target can remove these four configuration directories, scripts/preview.ts, its package.json command and tests/preview.test.ts.
