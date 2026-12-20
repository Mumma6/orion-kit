# Upgrade from 33372bc

## Before cutover

Stop writes and webhook forwarding. Back up with pg_dump, restore into an isolated PostgreSQL 16 database and rehearse there. Compare user, preference and task counts, user IDs, ownership and Stripe mappings before and after. Treat old billing fields as untrusted because older preference requests could edit them. Independently reconcile customer ownership, subscriptions, prices and periods against Stripe before admitting traffic. Migration 004 retains the mapping and withholds paid features and portal access until the subscription metadata userId matches the local owner. Complete reconciliation before reopening traffic. Resolve any missing or mismatched metadata with the original checkout evidence. Never set customer_verified manually. Rotate any NEXT_PUBLIC_AXIOM_TOKEN that previously reached a browser.

Use the final users, tasks and user_preferences shapes in `migrations/001_legacy.sql`. The old Drizzle journal references missing SQL and contains destructive history. Do not replay it. The new runner recognizes an existing users table including schema-push installs, checks the required columns and records the baseline in orion_versions. Earlier Clerk or partial schemas need a reviewed manual mapping first. Fix duplicate normalized emails, unsupported password hashes, orphan rows and inconsistent subscription mappings from the backup or provider. Never guess an owner.

## Apply

1. Supply a dedicated migration connection in DATABASE_URL plus the validated runtime environment. Run `pnpm db:migrate`. The runner checks migration checksums and commits the pending batch atomically.
2. Check row counts, preferences, account credential links, task IDs and billing identifiers. Legacy timestamps are interpreted as UTC. bcrypt credentials still work. New and reset passwords use Better Auth. Old bearer tokens stop working. Clear old browser storage, sign in again and verify previously unverified addresses. Users without a hash can request a password reset.
3. Configure the new server-side Stripe variables, resume the webhook on `/webhooks/stripe` and reconcile with `pnpm billing:sync`. Verify active entitlements. Test login, task edits, recovery and logout before reopening traffic.

## Routes and rollback

Point the public and dashboard hosts at one origin. Redirect the previous dashboard root to `/dashboard`. Preserve `/login`, `/signup` and `/dashboard/*`. Route the old docs domain to `/docs` with paths appended. Existing guide paths have redirects. Keep `/health`. Retire the separate bearer JSON API. External clients must migrate to the browser workflow or implement a separately authenticated API using the feature operations. Do not proxy legacy tokens. Replace old per-app environment files and remove old jobs and deployment roots.

Before commit, failed migrations roll back. After commit restore the verified backup and old binaries together if required. New writes and credentials created after cutover need separate reconciliation. There is no automatic downgrade. Retain the backup and record webhook replay boundaries until acceptance.
