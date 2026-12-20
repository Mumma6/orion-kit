# Orion Kit

A TypeScript SaaS starter built with Turborepo and pnpm. Four independently runnable apps share small packages for identity, payments, email, persistence and UI. Start with a real PostgreSQL database and a local inbox. No cloud account is required.

## Start locally

Use this template on GitHub and clone your copy. Install Node 24 LTS (24.15 or newer), pnpm 10.34.10 and Docker with Compose v2. To use an existing local PostgreSQL 16 instance, follow [the database setup](apps/docs/content/start.md) first.

```sh
pnpm install --frozen-lockfile
pnpm setup:local
pnpm dev
```

Open http://127.0.0.1:3000 with JavaScript enabled. Choose Create account, register with a synthetic email such as alex@example.org, open the local inbox and verify your address. Sign in, create a task and reload. Your account and tasks survive a restart.

| Workspace             | Local port | Responsibility                                                  |
| --------------------- | ---------- | --------------------------------------------------------------- |
| [web](apps/web)       | 3000       | Public site and links to the product                            |
| [app](apps/app)       | 3001       | Accounts, private workspace, settings and checkout              |
| [api](apps/api)       | 3002       | Signed Stripe webhooks and service health                       |
| [docs](apps/docs)     | 3004       | Rendered guides and redirects                                   |
| [studio](apps/studio) | 3003       | Optional local Adminer tool, started only with `pnpm db:studio` |

Setup creates a private `.env`, runs PostgreSQL on loopback port 54329 and migrates `orion_local` and `orion_test`. Run it again after updates. Stop Compose with `docker compose stop`. The inbox exposes local verification links. Never expose a development port to the network.

## Adapt the template

Read [how to replace features and providers](apps/docs/content/customize.md). Choose the private product in [product.ts](apps/app/src/product.ts), edit the [landing example](apps/web/src/example.tsx), set [branding](packages/config/src/brand.ts), adjust [plans](packages/types/src/plans.ts) and customize [design tokens](packages/ui/public/style.css). The example is private to each account. Turn on payments only after mapping your own prices.

[Architecture and imports](apps/docs/content/architecture.md) · [Environment and deployment](apps/docs/content/operations.md) · [Billing and retries](apps/docs/content/billing.md) · [Migration and rollback](apps/docs/content/migration.md)

## Contributor checks

```sh
pnpm run doctor
pnpm check
pnpm test:db
pnpm build
pnpm exec playwright install --only-shell chromium
pnpm test:e2e
```

`pnpm check` verifies formatting, workspace lint, strict types, the dependency graph, unit tests and docs. `pnpm format` applies formatting. Tests use an isolated loopback database. Playwright starts all four compiled services on ports 3955 through 3958. For one app use `pnpm exec turbo run build --filter=web` and `pnpm --filter web start`. Use `pnpm start` for all four after a full build.

| Optional operation                          | Root command                               |
| ------------------------------------------- | ------------------------------------------ |
| Seed an empty, verified local account       | `SEED_EMAIL=alex@example.org pnpm db:seed` |
| Apply a reviewed migration batch            | `pnpm db:migrate`                          |
| Process mail retries and expire old records | `pnpm jobs`                                |
| Reconcile configured Stripe customers       | `pnpm billing:sync`                        |

## Working with agents

Start with [AGENTS.md](AGENTS.md). Use the [feature](.agents/skills/orion-feature/SKILL.md), [adapter](.agents/skills/orion-adapter/SKILL.md), [data](.agents/skills/orion-data/SKILL.md) and [UI](.agents/skills/orion-ui/SKILL.md) skills. GitHub Copilot has read-only [guide](.github/agents/orion-guide.agent.md) and [reviewer](.github/agents/orion-review.agent.md) profiles. Ask the guide to map a change to the owning workspace or the reviewer to check a migration and its rollback plan.

## License

MIT · Martin Linde Persson
