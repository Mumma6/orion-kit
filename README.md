# Orion Kit

A TypeScript SaaS starter with a server-rendered React workspace, local PostgreSQL, Better Auth and optional Stripe subscriptions. One Node process serves the site, dashboard, docs and webhook. No cloud accounts required for local development.

## Start locally

Use this template on GitHub and clone your copy. Install Node 24 LTS (24.15 or newer), pnpm 10.34.10 and Docker with Compose v2. For an existing local PostgreSQL 16 instance, follow [the database setup](docs/start.md) before running setup.

```sh
pnpm install --frozen-lockfile
pnpm setup:local
pnpm dev
```

Open http://127.0.0.1:3000 in a browser with JavaScript enabled. Choose Create account, use a synthetic email and open the local inbox. Verify your address, sign in, create a task and reload. The same account works after a restart. Local inbox messages are visible to other users of this machine. Never expose the development server.

Setup generates `.env`, starts PostgreSQL on loopback port 54329 and migrates `orion_local` and `orion_test`. Run it again after updates. No default credentials or seeded accounts. Stop the containers with `docker compose stop`.

**Upgrading an existing project?** Read the [migration guide](docs/migration.md) before connecting a database. The old Drizzle journal is incomplete. This release intentionally retires bearer clients and the separate API host.

## Contributor checks

```sh
pnpm doctor
pnpm check
pnpm test:db
pnpm build
pnpm exec playwright install --only-shell chromium
pnpm test:e2e
```

`pnpm check` runs format verification, Biome lint, strict TypeScript, unit tests and docs validation. Run `pnpm format` to apply formatting. Integration tests and Playwright use only the local orion_test database. Playwright starts the compiled server on 127.0.0.1:3955. Use `pnpm start` to run the compiled app on the configured origin. Deployments must run `pnpm db:migrate` separately.

| Optional action                                          | Command                                    |
| -------------------------------------------------------- | ------------------------------------------ |
| Add one example task to an empty verified local account  | `SEED_EMAIL=alex@example.org pnpm db:seed` |
| Open Adminer on 127.0.0.1:3003 with the Compose database | `pnpm db:studio`                           |
| Process mail retries and expire old records              | `pnpm jobs`                                |
| Reconcile configured Stripe customers                    | `pnpm billing:sync`                        |

## Find your way

- [Architecture and versions](docs/architecture.md) · [Replace Tasks](docs/customize.md)
- [Environment and deployment](docs/operations.md) · [Billing and retries](docs/billing.md)
- [Agent instructions](AGENTS.md) · [Feature skill](.agents/skills/orion-feature/SKILL.md) · [Database skill](.agents/skills/orion-data/SKILL.md) · [Browser skill](.agents/skills/orion-ui/SKILL.md)

The same guides are available in the app at `/docs`. The Markdown in this repository is the source of truth.

## Working with agents

Start with the nearest AGENTS.md. The skills in .agents/skills describe feature replacement, database changes and browser checks. GitHub Copilot also has two read-only profiles, [Orion guide](.github/agents/orion-guide.agent.md) and [Orion reviewer](.github/agents/orion-review.agent.md). Try asking the guide which files own a private feature or ask the reviewer to trace an upgrade through the data and billing tests.

## License

MIT · Martin Linde Persson
