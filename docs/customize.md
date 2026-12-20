# Make it yours

Use GitHub’s template action or copy the tracked tree into an empty repository. Change the package name in package.json, update `src/brand.ts`, replace the mark in `public/mark.svg` and edit the Logo component. Update page copy in `src/ui/public.tsx` and theme tokens in `public/style.css`. The brand feeds titles, email, navigation and repository links. Preserve existing license and author attribution.

## Replace Tasks with private Notes

1. Add `migrations/005_notes.sql`. Create a notes table with an identity primary key, a required text body and `user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE`. Index `(user_id,id DESC)`. Run `pnpm setup:local`. Leave historical SQL intact.
2. Create `src/notes/routes.tsx`. Follow the small feature exports consumed by `src/dashboard.tsx` and `src/server.tsx`. Provide navigation for `/dashboard` and `/dashboard/notes`. Render a labeled body field in a POST form to `/dashboard/notes`. Export an Example for the landing page and return null from featureSettings if unused.
3. In featurePage, select the last 20 bodies with `WHERE user_id=$1 ORDER BY id DESC LIMIT 20`. In featureAction, check the exact path and parse `z.strictObject({body:z.string().trim().min(1).max(2000)})`. Insert with the authenticated user and bound parameters. Return the notes path. Identity and billing stay unchanged. Keep the same argument positions as the Tasks functions in src/tasks/routes.tsx. Export seedFeature(pool, user) from the model to add a first example for a verified local user.
4. Switch the two routes imports, change the seedFeature import in scripts/tools.ts to src/notes/model.ts and update brand.units in src/brand.ts. Use the existing membership limit in writes, replace task tests with persistence and cross-account assertions, and adjust these docs. Retire task routes with explicit redirects if already published. Remove `src/tasks`. Keep prior data until an owner explicitly approves its export or retirement.

Run `pnpm check`, `pnpm test:db`, `pnpm build` and `pnpm test:e2e`. Verify a note survives reload and stays private. Review settings, billing, empty states and docs in both themes.
