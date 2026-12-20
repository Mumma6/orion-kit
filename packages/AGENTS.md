# Workspace packages

Start at the package manifest and its exported entry points. Add a dependency to the package that consumes it. Keep every public subpath explicit.

- `contracts` owns JSON shapes and portable rules. `client` parses the response. `ui` owns reusable components and tokens. Keep all three browser-safe.
- `config` separates public origins, local environment loading and server settings. Validate each service at its boundary.
- `database` owns Drizzle schema, migrations and feature queries. Read [migration rules](database/migrations/AGENTS.md) before changing storage.
- `auth` owns session policy. `payment` owns Stripe synchronization. `email` owns templates and delivery. `jobs` owns Trigger scheduling and retries. `observability` owns telemetry fields.
- Keep provider-specific types in their owning package. Check dependency direction with `pnpm analyze`. Verify exposed behavior from a consuming workspace.
