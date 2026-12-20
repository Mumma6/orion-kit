# Working on Orion

Start with the [ownership map](apps/docs/src/content/docs/docs/architecture.md) and the closest directory instructions. Read the actual feature and its tests before editing. Keep unrelated work and historical migrations intact.

## Boundaries

- Four independent applications live in `apps`. Each owns its framework entry points and feature composition. Shared code lives in named `packages` with explicit exports. Never import another application.
- Use Tasks as the reference. Trace `contracts → database → apps/api → client → apps/app`. Expose a narrow public response. Keep SDKs, secrets, database handles and credentials off the browser.
- Derive the actor from the verified session on every private request. Keep origin, owner and stale-account checks. Put decisions in typed functions, provider calls in their packages and transport in Route Handlers.
- Use strict inferred types and Zod at boundaries. Fix invalid inputs and unsafe narrowing at the source. Keep package ownership, tests and Starlight examples aligned.

## Work locally

1. Use the pinned Node and pnpm versions. Run `pnpm install --frozen-lockfile` and `pnpm setup:local`. Use only synthetic accounts and loopback `orion_test` for tests.
2. Select a focused workflow in [.agents/skills](.agents/skills). Add a failing test that describes the behavior. Review failure, retry and account switching paths.
3. Run `pnpm format` and `pnpm check`. Run `pnpm test:integration` for persisted behavior. For app changes run `pnpm build` and `pnpm test:e2e` after stopping local servers. See [testing](apps/docs/src/content/docs/docs/testing.md).
4. Report changed behavior, evidence, remaining risks and unverified provider behavior. Use explicit authorization for publishing, deployments, remote data and live integrations. Never include secret values in reports or test artifacts.
