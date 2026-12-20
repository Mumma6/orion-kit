# Make it yours

Start a fresh GitHub repository from this template. Change the root package name, update `packages/config/src/brand.ts`, replace `packages/ui/public/mark.svg` and edit Logo in `packages/ui/src/layout.tsx`. Adjust the landing copy in `apps/web/src/landing.tsx` and theme tokens in `packages/ui/public/style.css`. Keep the existing license and author attribution.

## Replace Tasks with private Notes

1. Add `packages/database/migrations/005_notes.sql` with a notes table. Use an identity primary key, a required text body, `user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE` and an index on `(user_id,id DESC)`. Run `pnpm setup:local`. Leave historical SQL intact.
2. Create `apps/app/src/notes/model.ts` and `routes.tsx`. Follow the Product interface in `apps/app/src/product.ts`. Export navigation for /dashboard and /dashboard/notes. Render the last 20 private notes using `WHERE user_id=$1 ORDER BY id DESC LIMIT 20`. Add a labeled body field and a POST form to /dashboard/notes. Return null from featureSettings if unused.
3. In featureAction check the exact path and parse `z.strictObject({body:z.string().trim().min(1).max(2000)})`. In a single transaction lock the user, check membership and usage, then insert with the authenticated user and bound parameters. Return the notes path. Implement seedFeature for a verified local user.
4. Switch the two imports in `apps/app/src/product.ts`. Update `apps/web/src/example.tsx` and the units in the brand. Replace the Tasks assertions with Notes validation, persistence, quota, isolation and billing tests. Remove the old feature directory and any unused task-specific exports in ui and types. Keep prior data until an owner approves its export or retirement.

Run `pnpm check`, `pnpm test:db`, `pnpm build` and `pnpm test:e2e`. Verify a note survives a restart and stays private. Review settings, billing, empty states and docs in both themes.

## Replace a provider

**Email**. Implement MailTransport in `packages/email/src/transport.ts` or a dedicated adapter. Its argument contains id, to, subject and html. Reuse id as the provider's idempotency key and throw on unsuccessful delivery. Select it in `packages/email/src/provider.ts`. Validate any new secrets and mode in `packages/config/src/server.ts`. Both initial delivery and retries use this selection. Keep the outbox and local capture independent of the transport. Test with the alternative transport in `tests/providers.integration.ts`.

**Payments**. Implement Billing in `packages/payment/src/billing.ts`. Select the adapter there. Keep checkout, portal, cancellation checks, signed events and reconciliation together. Configure provider-specific secrets at the server boundary. Add a versioned migration for any new identifiers. Keep the owner lock and receipt transaction, migrate active customers separately and run the [delivery tests](/docs/billing) before switching. Update the provider-specific webhook route and UI copy if the provider changes. The dashboard and auth package never depend on an SDK.

**UI**. Replace the theme and layout exports under packages/ui. Preserve accessible labels, the form contract, dialog focus and the explicit asset allowlist. Branding and plan names come from packages/config and packages/types.

## Add or remove a workspace

Create a private manifest under apps or packages. Declare dependencies with workspace:* and export only the intended subpaths. Use the existing source, types and compiled export conditions. Add build, typecheck and lint commands. Start persistent dev and start tasks only for services. Use `pnpm exec turbo run build --filter=app --dry=json` to inspect the affected graph. Remove consumers before deleting a package, then regenerate the lockfile with `pnpm install`. Update graph assertions and the build matrix when retiring an app.
