# Orion Kit

Build a SaaS product with Next.js, React, TypeScript and PostgreSQL. Orion includes a working task manager so you can study an entire feature before replacing it with your own.

## Start locally

Use Node 24.15+ on the 24.x line, pnpm 10.34.10 and Docker Compose v2. From the repository root run

```sh
pnpm install --frozen-lockfile
pnpm setup:local
pnpm run doctor
pnpm dev
```

Open [the website](http://127.0.0.1:3000), create a synthetic account and follow **Open local inbox** to verify it. Sign in, add a task and reload. Setup generates a private `.env` and migrates two loopback databases. The [setup guide](apps/docs/src/content/docs/docs/index.md) also covers existing local PostgreSQL.

| Project                            | Open locally                  | Owns                                                           |
| ---------------------------------- | ----------------------------- | -------------------------------------------------------------- |
| [web](apps/web/app)                | [3000](http://127.0.0.1:3000) | Static Next.js marketing site with an interactive example      |
| [app](apps/app/app)                | [3001](http://127.0.0.1:3001) | Dashboard, React Server Components, forms and TanStack Query   |
| [api](apps/api/app)                | [3002](http://127.0.0.1:3002) | Independent Next.js Route Handlers, sessions and authorization |
| [docs](apps/docs/src/content/docs) | [3004](http://127.0.0.1:3004) | Astro Starlight guides and search                              |

## Read a feature

Start with the [public contract](packages/contracts/src/tasks.ts), [route](apps/api/app/api/tasks/route.ts) and [Drizzle operations](packages/database/src/tasks.ts). Follow the [typed client](packages/client/src/index.ts) to the [dashboard](apps/app/features/tasks). The [walkthrough](apps/docs/src/content/docs/docs/tasks.md) explains ownership, row locking, conflict handling and cache invalidation.

- [Architecture and package map](apps/docs/src/content/docs/docs/architecture.md)
- [Design choices and alternatives](apps/docs/src/content/docs/docs/decisions.md)
- [Customize the starter](apps/docs/src/content/docs/docs/customize.md)
- [Upgrade an existing database](apps/docs/src/content/docs/docs/database.md)
- [Better Auth, Stripe, React Email, Resend and Trigger.dev](apps/docs/src/content/docs/docs/services.md)
- [Deployment, PostHog and Axiom](apps/docs/src/content/docs/docs/deployment.md)
- [Conventions for human and AI contributors](AGENTS.md)

## Verify a change

Stop the dev servers before building and running the browser suite.

```sh
pnpm check
pnpm test:integration
pnpm build
pnpm exec playwright install --only-shell chromium
pnpm test:e2e
```

Read the [testing guide](apps/docs/src/content/docs/docs/testing.md) for what each command covers. Integration tests use disposable local PostgreSQL. Browser tests run production builds. Stripe, email delivery, telemetry and worker transports use controlled fixtures in automated tests.

## Before going live

Read the [deployment checklist](apps/docs/src/content/docs/docs/deployment.md). PR previews intentionally disable private data. Rehearse a database upgrade on a backup, test the exact HTTPS host pair and verify delivery, worker schedules, Stripe events and log retention with your own isolated provider accounts. Keep secrets on the API and worker. Never expose the local inbox on a public host.

## License

[MIT](LICENSE)
