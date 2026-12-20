---
name: orion-data
description: Change the Drizzle schema, upgrade a legacy Orion database, or change task ownership, pagination and quotas.
---

Read `packages/database/migrations/AGENTS.md` and `apps/docs/src/content/docs/docs/database.md`.

1. Edit `packages/database/src/schema.ts`, then run `pnpm db:generate`. Review generated SQL and commit the new snapshot and journal together.
2. Run `pnpm setup:local` to migrate both loopback databases. Verify repeated execution, imported IDs, credentials, preferences and billing ownership in `migration.integration.test.ts`.
3. In `tasks.integration.test.ts` test foreign ownership, stale revisions and concurrent writers at the final free slot. Keep reads lossless for old data.
4. Run `pnpm test:integration` and `pnpm check`. Document any staged rollout or recovery sequence. Leave remote migrations to a separately authorized operation.
