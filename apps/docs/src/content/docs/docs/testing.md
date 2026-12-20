---
title: Verification
description: Reproduce local checks and understand which failures they catch.
---

Run [local setup](/docs/) first. Stop the development servers to free ports 3000, 3001, 3002 and 3004.

```sh
pnpm check
pnpm test:integration
pnpm build
pnpm exec playwright install --only-shell chromium
pnpm test:e2e
```

- `pnpm check` combines `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm analyze`. Type checking includes Next route types and Astro diagnostics. Knip checks unused exports and dependencies. Dependency Cruiser checks the module graph.
- `pnpm test:integration` uses a real PostgreSQL server on loopback. Use a disposable `orion_test`. Never point it at a shared database. The suite covers migration history, account isolation, password recovery, contention, billing events and mail retries. External transports use controlled inputs.
- Playwright starts all four production builds. It checks direct API calls and the dashboard rewrite, including email verification, password reset and revocation. Chromium runs wide and narrow viewports with both color preferences. Automated accessibility checks complement manual keyboard and screen-reader testing.
- `pnpm lint:fix` and `pnpm format` apply safe fixes. Review the diff. The pre-commit hook processes staged files. Generated snapshots belong to Drizzle Kit.

## Before release

Smoke-test the public root, static fonts, search and deep links. Test a new account through the intended HTTPS origin, check cookie scopes and replay a test webhook. Exercise idempotency after interrupting the worker. Confirm alerts and retention. A successful build alone cannot validate a provider account.
