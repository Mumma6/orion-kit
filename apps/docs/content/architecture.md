# Four apps, one workspace

```text
web   → links → app → auth → email
  ↓              ↓      ↓       ↓
docs          product → PostgreSQL
                        ↑       ↑
api → signed events → payment   jobs
```

The web and docs servers run without a database. The workspace serves both HTML and browser form actions. The API handles provider callbacks. Sessions stay on the workspace host. PostgreSQL transactions protect ownership, subscriptions and the mail queue. Studio is a local Compose tool only.

## Why this split

| Design                                           | Deployments and previews             | Browser and state                              | Cost                                                                                          |
| ------------------------------------------------ | ------------------------------------ | ---------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Separate browser and data API                    | Pair web, app, docs and API previews | Cross-origin auth and a client cache           | Useful with external clients. Requires a separate client contract                             |
| Independent web, docs, workspace and webhook API | Four app roots, one local command    | Same-origin HTML and writes, host-only cookies | Separate scaling and a small shared data contract. Requires routing and compatible migrations |
| Combined Node service                            | One preview                          | Same-origin server reads                       | Simplest hosting. Public content changes redeploy the private app                             |

The middle option keeps the Turborepo layout and each team's deployment boundary. The original dashboard was the only in-repository consumer of the bearer API. An external client still needs an explicit migration. No browser fetches internal API endpoints for server-rendered reads.

## Module ownership

- `apps/app/src/product.ts` selects the feature. `apps/app/src/dashboard.tsx` owns authentication, CSRF checks and dispatch. The browser sends a session-bound proof and the server derives the actor. A write triggers a fresh read. Pages use no-store. There is no client task cache.
- `packages/auth` owns Better Auth and account updates. The caller supplies the mandatory billing guard for deletion. `packages/email` owns delivery and templates. `packages/jobs` retries failed mail and expires old records.
- `packages/payment` owns checkout, the portal, webhook processing and reconciliation. The app and API consume the Billing interface. `packages/database` owns the pool, transactions, reviewed SQL and upgrade runner.
- `packages/types` owns public plan definitions, statuses and safe errors. `packages/ui` owns reusable views, CSS, local fonts and the browser script. Documents are repository-owned Markdown under apps/docs/content. React renders the HTML. JavaScript handles form submissions and dialogs.
- `packages/http` owns transport policies and readiness. `packages/observability` emits redacted events. `packages/config` validates service-specific settings. `packages/typescript-config` supplies the strict compiler configuration.

Use exports instead of importing sibling source files. Apps never depend on other apps. Each package declares its direct dependencies. [Turborepo](https://turborepo.dev/docs/reference/configuration) runs dependency builds and type checks first. Development and tests select TypeScript source using the orion-source condition. Normal Node processes resolve compiled JavaScript. Runtime processes bypass the build cache. Tests check the graph, server-only dependencies and service isolation.

## Data and rendering

Instants use UTC. Date inputs use YYYY-MM-DD. Server actions return a destination or safe error. Forms require JavaScript. Each navigation needs a server request.

Task reads use a repeatable-read snapshot. Count all four statuses across the account. Completed divided by non-cancelled gives the completion rate, with zero for an empty denominator. All rows count toward storage. Pages contain eight items sorted by creation time and then ID, both descending. Inserts lock the owner before counting. Edits use last writer wins within that account.

## Version decisions

Reviewed on 2026-12-20 against npm stable tags and peers. [Node 24 LTS](https://nodejs.org/en/about/previous-releases) is the CI baseline with matching Node types. Recheck types when moving that baseline to 26. pnpm 10.34.10 stays pinned because the pnpm 10 launcher failed with ENOEXEC switching to 12.30.1 on macOS. Move after testing native bootstrap and a clean frozen install on macOS and Linux.

[Fastify 5](https://fastify.dev/docs/latest/Guides/Migration-Guide-V5/) and [React 19](https://react.dev/reference/react-dom/server/renderToStaticMarkup) handle routing and HTML. [Better Auth](https://better-auth.com/docs/adapters/postgresql) uses the pg pool. Reviewed SQL replaces schema push. [PostgreSQL locking](https://www.postgresql.org/docs/16/transaction-iso.html) makes the quota check work across processes. PostgreSQL 16 matches the local and CI baseline. Test the next supported major with an upgraded fixture before changing the Compose volume format.
