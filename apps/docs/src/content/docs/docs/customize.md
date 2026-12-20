---
title: Add or replace a feature
description: Add a project workflow and retire the demonstration tasks without losing user data.
---

## Add projects

1. Define a strict `projectInput` and a public response in `packages/contracts/src/projects.ts`. Export the subpath. Write a failing contract test for a client-supplied owner ID.
2. Add a table with an owner foreign key and an index for your actual sort order. Generate and review the [migration](/docs/database/). Write the ownership predicate beside the query. Test two users and concurrent updates.
3. Put decisions such as a project quota in a pure function. Use a transaction only when several operations must agree. Keep the query in `database` and call it from an `authenticated` route under `apps/api/app/api/projects`.
4. Add an operation to `createClient`. Provide the expected output schema and a cancellation signal for reads. Add a dashboard route, key by account and filter, then invalidate the relevant queries after a mutation.
5. Link it from `features/session/sidebar.tsx`. Test empty, pending, failure, narrow display, keyboard interaction and account switching. Run the [verification suite](/docs/testing/).

## Retire Tasks safely

Migrate the dashboard overview and Insights first. Replace the sidebar links, profile default status, plan usage text, marketing example and seed. Search for `defaultTaskStatus`, `defaultStatus`, `taskKeys` and `TaskPage`. Keep older client routes until consumers have moved. Remove the handlers, client methods, exports, query code, health and doctor probes, fixtures and documentation together.

Archive existing user data with owner mappings before proposing a separate destructive migration. Never edit the original SQL or snapshots. Check the [upgrade path](/docs/database/) on a restored copy.

## Replace an external service

Keep SDK objects inside the provider package. Capture only the operations the caller needs. For example, changing the mail vendor should leave the auth workflow, verification link and job payload unchanged. Exercise success, a transient error and a duplicate delivery against the new transport. Validate new credentials only when enabled. Change the configuration, CI, deployment guide and recovery procedure together.
