---
title: Postgres and migrations
description: Follow a task from its typed API contract to a transaction, then rehearse a database upgrade safely.
---

## A task write

The API passes a verified user ID and a validated draft to `createTask` in `packages/database/src/tasks.ts`. The client cannot supply an owner or a completion timestamp.

```text
TaskInput  →  owner lock  →  entitlement and usage  →  insert
                                                         ↓
Task       ←  taskSchema  ←  Drizzle Zod projection  ←  returning
```

The owner lock serializes writers for one account. Under READ COMMITTED, a second writer counts again after the first commit. This keeps the final free slot safe even when two API instances race. Every status consumes a slot. The database enforces ownership through foreign keys and each mutation also checks the authenticated owner's ID.

The list query reads the counts and the page in one repeatable-read transaction. Indexes start with the owner, with a second index for status filters. Sorting by creation time and then ID keeps ties predictable. Search treats `%` and `_` as literal characters.

The same grouped query counts tasks created this week or month and tasks completed this week. Weeks start on Monday at local midnight. PostgreSQL uses the saved time zone and converts those boundaries to UTC. The default is UTC for missing or invalid preferences. Search and status filters change the page and its filtered count. The activity totals always cover the owner's entire workspace.

## Connections

Call `withDatabase` once per request or job. The callback receives a typed Drizzle database. Finish all queries before the callback returns.

On Neon, supply the pooled endpoint in `DATABASE_URL`. The [Neon serverless driver](https://neon.com/docs/serverless/serverless-driver) opens a WebSocket client for interactive transactions. An HTTP batch cannot branch on the results of a lock and count. Local Postgres.js connects directly to PostgreSQL on loopback. Both paths close the connection in a finally block.

## Change the schema

Edit `packages/database/src/schema.ts` and run the following from the repository root.

```sh
pnpm db:generate
pnpm setup:local
pnpm test:integration
```

Setup updates both local databases. To apply migrations only to the configured application database, use `pnpm db:migrate`. Review the generated SQL in `packages/database/drizzle` before applying it. Commit the SQL, snapshots and journal together. For a live table, add a nullable field first, backfill it and switch readers before enforcing a stricter constraint. Never edit applied files.

For a local example run `pnpm db:seed`. The command creates three tasks for a synthetic user without a password. Set `SEED_EMAIL` to an existing verified local account to populate its empty workspace instead. A second run leaves existing tasks alone. Use `pnpm db:studio` for local inspection on 127.0.0.1 port 3003. Stop it with Ctrl+C.

## Upgrade paths

1. **Empty database.** The Drizzle baseline creates the current tables. Later migrations add expiry and delivery indexes. Applied hashes and timestamps go in `public.orion_drizzle_migrations`.
2. **Original 1.x schema.** The old journal has missing SQL and destructive drops. The bridge checks the final 1.x table layout against `packages/database/migrations/001_legacy.sql`. It applies 002 through 004 transactionally. Resolve orphaned owners, duplicate normalized emails or inconsistent billing mappings from the backup before retrying. Credential hashes move to Better Auth accounts. Owners must sign in again. Many 1.x accounts were never marked verified. Configure Resend and confirm delivery before cutover. The first valid sign-in requests verification. Follow the link and sign in again. Legacy sign-in accepts up to 255 characters. New passwords are limited to 128. Imported billing identifiers require independent verification before paid access.
3. **Intermediate versions through 004.** The existing `orion_versions` checksums are verified. The baseline preserves tables and records the new Drizzle journal. Verified ownership and existing session records remain intact. Cookie compatibility still depends on the configured domain and secret.

For any upgrade, pause writes and webhook delivery. Back up the database, restore it in isolation and rehearse there. Compare user IDs, tasks, preferences, credential links and subscription ownership. Legacy timestamps are interpreted as UTC. The legacy bridge and Drizzle batch commit separately. If the second stage fails, keep writes paused, correct the cause and rerun. Roll back by restoring a tested backup with the previous application version.

For an authorized staging or production run, set `APP_ENV` to `staging` or `production` and supply a separate direct `DATABASE_MIGRATION_URL` using verified TLS. [Neon pooling](https://neon.com/docs/connect/connection-pooling) uses transaction pooling. The migration lock needs a direct session. Run migrations separately from builds and application startup.

## Check the guarantees

Inspect `packages/database/test/migration.integration.test.ts` for the fresh, concurrent, legacy and tampered-journal cases. The task suite tests account isolation, six writers competing for one slot, paid entitlement expiry and literal search. These tests run against local PostgreSQL. Rehearse hosted TLS and network behavior in your own isolated staging environment before release.
