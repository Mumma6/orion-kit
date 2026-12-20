---

name: orion-data
description: Change Orion PostgreSQL migrations, quotas, Stripe delivery or entitlements and test retries and upgrade behavior locally.
---

Read packages/database/migrations/AGENTS.md and apps/docs/content/migration.md. Use the testConfig helper for isolated PostgreSQL fixtures.

- For migration changes test an empty schema, an existing schema with no version table, a conflicting row and a second run. Keep identifiers stable.
- For quotas force competing writes at the last slot. Check the owner lock precedes the count on the same connection.
- For Stripe sign the original bytes with a synthetic secret. Stub only SDK calls. Assert the database state, receipt count and effective access after a duplicate, a late event and a thrown provider call. Check checkout return alone grants nothing.
- Run pnpm test:db and pnpm check. Use apps/docs/content/billing.md for operator recovery steps. Live reconciliation requires a separately authorized target.
