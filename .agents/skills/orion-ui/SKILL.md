---
name: orion-ui
description: Build or review responsive Next.js dashboard forms, marketing pages, design tokens and accessible React components in Orion.
---

Read `apps/docs/src/content/docs/docs/dashboard.md`. Start at the route and identify rendering, data and interaction owners.

1. Keep layout and initial data on the server. Add a client boundary at the smallest interactive region. Reuse `packages/ui/src` tokens and primitives through package exports.
2. Implement empty, error, pending and revoked-session states. Keep typed drafts after a failed submit. Check focus returns to the trigger after dialog dismissal.
3. Run `pnpm check`, `pnpm build` and `pnpm test:e2e`. Exercise keyboard navigation, 320px reflow, touch, theme switching and both desktop and mobile layouts. Review the rendered result as well as automated checks.
4. For a dashboard change, check stale form behavior and a second account. For marketing, verify the site also builds without provider credentials.
