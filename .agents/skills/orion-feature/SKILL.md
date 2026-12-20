---
name: orion-feature
description: Add or replace an Orion SaaS feature across contract, persistence, Next.js API, typed client and dashboard.
---

Follow `apps/docs/src/content/docs/docs/tasks.md` and `customize.md` beside it.

1. Define a strict input and explicit response in `packages/contracts`. Export the subpath and write tests for extra and missing fields.
2. Write owner-scoped Drizzle operations and test them on `orion_test`. Reuse the API authentication boundary. Validate body, dynamic params and query separately.
3. Add a client method. Key TanStack queries by account and filter. Use React Hook Form and the shared schema for interactive edits. Include failure and stale-account behavior.
4. Verify with `pnpm check`, `pnpm test:integration`, `pnpm build` and `pnpm test:e2e`. Update navigation, local seed, marketing examples and documentation if the reference product changes.
