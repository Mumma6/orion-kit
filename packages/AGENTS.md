# Shared packages

Keep imports one way from apps to packages. Export the smallest useful contract. Use workspace:* dependencies and explicit types, orion-source and default exports. Declare every runtime dependency locally.

Keep provider SDKs in their owning package. The app passes a billing guard into account deletion. Never remove this check during a provider swap. Scope database operations by the authenticated owner. Read database/migrations/AGENTS.md for SQL changes.

Run pnpm check, pnpm test:db and pnpm build. Include pnpm test:e2e for any package used by a browser workflow.
