---

name: orion-feature
description: Add or replace a private feature in Orion Kit, including its workspace navigation, forms, persistence and removal of Tasks.
---

Read apps/docs/content/customize.md and apps/AGENTS.md. Trace the navigation and action imports in apps/app/src/product.ts and the public example in apps/web/src/service.tsx.

1. Keep input parsing, owner-scoped operations and views in a feature directory. Use the existing authenticated dispatch and return a local path after a write.
2. Keep landing examples separate from real account rows. Preserve the settings slot or return null if unused. Update billing copy if the unit of usage changes.
3. Prove persistence after reload and deny another account’s edit. Check history navigation after sign-out. Verify the feature can be removed without rewriting identity.
4. Run pnpm check, pnpm test:db, pnpm build and pnpm test:e2e.
