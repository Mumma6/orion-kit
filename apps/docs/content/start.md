# Quick start

Use Node 24 LTS (24.15 or newer), pnpm 10.34.10 and Docker with Compose v2. From a new checkout run

```sh
pnpm install --frozen-lockfile
pnpm setup:local
pnpm dev
```

Open http://127.0.0.1:3000 on your machine. The public page links to the workspace on 3001. Webhooks use 3002 and docs use 3004. Studio is opt-in on 3003. Create an account with a synthetic address like `alex@example.org`. Open the local inbox, verify the address and sign in. Create a task and reload. Restarting the process preserves your data. Use the exact configured hostname, including `127.0.0.1`.

## Without Docker

Create empty `orion_local` and `orion_test` databases on local PostgreSQL 16 with a dedicated role that owns both. Before running setup, put two lines in a private `.env`, substituting your role, URL-encoded password and port.

```dotenv
DATABASE_URL=postgresql://ROLE:PASSWORD@127.0.0.1:5432/orion_local
TEST_DATABASE_URL=postgresql://ROLE:PASSWORD@127.0.0.1:5432/orion_test
```

Setup skips Docker when you supply DATABASE_URL. It appends missing local defaults, creates a random session secret and applies pending migrations. Repeating setup keeps the existing data and values. With Docker, keep the generated `.env` with its matching volume. If credentials are lost, restore them or recover the database from backup. Run `docker compose stop` to stop the services without deleting data.

## Explore

- [Architecture and decisions](/docs/architecture)
- [Replace the example feature](/docs/customize)
- [Local and hosted configuration](/docs/operations)
- [Test billing](/docs/billing)
- [Upgrade an existing kit](/docs/migration)
