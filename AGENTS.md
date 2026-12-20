# Orion Kit

Read the nearest AGENTS.md first. Start with `git status -sb`. Preserve unrelated edits. Use English for code and documentation.

## Run locally

Use Node 24 LTS and the pnpm version pinned in package.json. Run `pnpm install --frozen-lockfile`, `pnpm setup:local` and `pnpm doctor`. Run `pnpm dev` on http://127.0.0.1:3000. Use only synthetic accounts and loopback databases for checks. Keep .env, cookies, mail links, screenshots with private data and service keys out of commits and logs.

## Change paths

- Start in `src/dashboard.tsx` for private pages and `src/server.tsx` for public transport. See [.agents/skills/orion-feature/SKILL.md](.agents/skills/orion-feature/SKILL.md) when adding or replacing product features.
- For SQL or billing changes follow [.agents/skills/orion-data/SKILL.md](.agents/skills/orion-data/SKILL.md). Add immutable numbered migrations. Never run schema push.
- For design and interaction work use [.agents/skills/orion-ui/SKILL.md](.agents/skills/orion-ui/SKILL.md). Maintain `docs/` with the implementation.

## Verify

Run `pnpm check` for every change. Run `pnpm test:db` for data, integration or auth changes. Run `pnpm build` before `pnpm test:e2e` for user-facing changes. Run the entire sequence before release. Report what actually ran, skipped checks and simulated services. Keep deployment and hosted migrations separate from verification.
