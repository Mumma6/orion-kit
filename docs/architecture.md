# One origin, one process

```text
Browser → Fastify → Better Auth → PostgreSQL
                 ↘ Workspace → feature queries
Stripe → signature → receipt + subscription transaction
Mail queue → local inbox or optional Resend
```

The public site, account pages, dashboard and docs share one server. React renders the HTML. A small browser script handles dialogs, submissions, validation feedback, copying and theme switching. Only explicit public assets can reach the browser. Enable JavaScript for forms. Markdown is trusted repository content.

## Options considered

| Design                     | Local setup and previews              | Sessions, rendering and consumers                                                                | Maintenance                                                           |
| -------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Three Next apps            | Three builds and preview URLs         | Keep a standalone API for external consumers. Coordinate CORS, cookies and client cache identity | Least code movement. Three runtime configs and repeated types         |
| Public site plus workspace | Two builds, link preview pairs        | Same-origin private routes, public site can deploy separately                                    | Good for independent marketing teams. Still shares branding and docs  |
| One Node app               | One preview with one database and URL | Server reads directly, one cookie boundary, no API consumer found outside the old dashboard      | Largest initial rewrite. One strict TS project and removable features |

All three can use a local database, Zod contracts and optional providers. The last option removes cross-site coordination and browser data caches. It costs a server round trip per navigation, gives up independent deploys and replaces the old HTTP API. The Node process needs a host that supports PostgreSQL connections and filesystem reads.

## Boundaries

`src/server.tsx` owns transport. Both the server and the [read-only preview](/docs/operations) use the asset allowlist in `src/ui/assets.ts`. `src/identity` owns credential and email lifecycle. `src/billing` owns entitlements and Stripe. `src/dashboard.tsx` checks the database session on every request. Actions also require the same origin and a session-bound form proof. A successful write navigates to a fresh server read. Pages use no-store. There is no client task cache. Dates in forms use YYYY-MM-DD. Database instants use UTC and cross HTML boundaries as formatted values. Mutation responses contain only a destination or a safe error.

Task reads use a repeatable-read snapshot. Count all four statuses across the account. Completed divided by non-cancelled gives the completion rate, with zero for an empty denominator. All rows count toward storage. Pages contain eight items sorted by creation time and then ID, both descending. Inserts lock the owner before counting. Edits use last writer wins within that account.

## Version decisions

Reviewed on 2026-12-20 against npm stable tags and peers. [Node 24 LTS](https://nodejs.org/en/about/previous-releases) is the CI baseline with matching Node types. Recheck types when moving that baseline to 26. pnpm 10.34.10 stays pinned because the pnpm 10 launcher failed with ENOEXEC switching to 12.30.1 on macOS. Move after testing native bootstrap and a clean frozen install on macOS and Linux.

[Fastify 5](https://fastify.dev/docs/latest/Guides/Migration-Guide-V5/) and [React 19](https://react.dev/reference/react-dom/server/renderToStaticMarkup) handle routing and HTML. [Better Auth](https://better-auth.com/docs/adapters/postgresql) uses the pg pool. Reviewed SQL replaces schema push. [PostgreSQL locking](https://www.postgresql.org/docs/16/transaction-iso.html) makes the quota check work across processes. PostgreSQL 16 matches the local and CI baseline. Test the next supported major with an upgraded fixture before changing the Compose volume format.
