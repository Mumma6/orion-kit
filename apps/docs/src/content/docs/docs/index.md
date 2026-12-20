---
title: Start locally
description: Run the four applications and verify your first account.
---

Use Node 24.15 or later in the 24.x line, pnpm 10.34.10 and Docker with Compose v2. Clone [Orion Kit](https://github.com/Mumma6/orion-kit), open its root directory and run these commands.

```sh
pnpm install --frozen-lockfile
pnpm setup:local
pnpm run doctor
pnpm dev
```

Setup writes missing values to the root `.env`, creates a random authentication secret and starts PostgreSQL on loopback port 54329. It migrates `orion_local` and `orion_test`. Repeating setup reuses the same volume and secrets. Keep `.env` private.

Already have PostgreSQL? Before setup, create both databases, use a local role that owns the databases or has permission to create schemas and tables and set `DATABASE_URL` and `TEST_DATABASE_URL` in `.env`. Use the form `postgresql://user:password@127.0.0.1:5432/orion_local` and the equivalent for `orion_test`. Omit query parameters. Setup requires both URLs and skips Docker when you supply your own pair. If switching from Compose, remove `ORION_COMPOSE=1` from the root file, replace the two URLs together and keep the original volume credentials safe.

## Try a real write

1. Visit [the marketing site](http://127.0.0.1:3000) and choose **Create account**. Use an invented address.
2. Follow **Open local inbox**, open the verification link and confirm. Sign in at [the dashboard](http://127.0.0.1:3001).
3. Create a task and reload. Open the network panel and filter by `/api/tasks`. Check the [API health response](http://127.0.0.1:3002/health) directly.
4. Keep these [local guides](http://127.0.0.1:3004/docs/) open and [trace the request](/docs/tasks/).

The capture inbox exposes local links. Use synthetic data and keep the servers on loopback. A missing Stripe account leaves the free plan available. [Configure external services](/docs/deployment/) in your own isolated environment.

## Troubleshooting

If setup cannot reach PostgreSQL, check Docker, port 54329 and the existing volume's credentials. Never remove a volume to clear a password error. If a form is rejected, use the same host spelling everywhere. `localhost` and `127.0.0.1` are different origins. Stop dev servers before [running browser tests](/docs/testing/).
