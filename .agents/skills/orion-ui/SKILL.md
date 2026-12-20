---

name: orion-ui
description: Design and verify Orion public pages, account flows, dashboard, email previews and docs in both themes and viewport sizes.
---

Use the tokens in packages/ui/public/style.css and primitives in packages/ui/src/layout.tsx. Keep fonts local. Dashboard markup is rendered on the server. Use native dialogs with focus return and a labeled submit action.

Run pnpm check and pnpm build, then pnpm test:e2e. For visual review set SHOTS to an absolute, private output directory before running Playwright. Inspect desktop and mobile images in both themes and test a long title. Include keyboard entry, focus after Escape, empty and failed forms, narrow reflow and a persisted change after reload. Keep screenshots synthetic. Axe checks cover only part of accessibility.
