---
title: Engineering decisions
description: Understand the choices behind the first feature, the alternatives and when to revisit them.
---

## Keep four release boundaries

The marketing site can prerender without private data. Starlight builds a searchable manual. The dashboard renders the authenticated experience. The [Next.js API](https://nextjs.org/docs/app/guides/backend-for-frontend) can serve a second client independently. Each carries its own build and environment cost. [Turborepo workspace packages](https://turborepo.dev/docs/core-concepts/internal-packages) let the four targets share contracts without a package publishing step.

The API uses JSON, HTTP status codes and Zod schemas. The typed client also validates successful responses, which matters when a different API version is deployed. [tRPC](https://trpc.io/docs/quickstart) offers useful inference when all clients share a router version. It would add another protocol and release dependency here. Add contract versions before incompatible public changes.

[Better Auth](https://better-auth.com/docs/concepts/cookies) owns credentials and revocable database sessions. A same-origin [dashboard rewrite](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites) keeps cookies first party. This costs an extra network hop for browser writes but avoids storing bearer tokens in browser storage. Test again on real HTTPS hosts when changing domains.

## Prefer a small typed core

We compared two implementations of one account-email workflow in an isolated Node 24 experiment. The same six scenarios checked success, expiry, permanent rejection, transient exhaustion, recovery and timeout. Each implementation preserved the delivery ID across attempts. Both passed.

| Design                                  | Dependency and failure handling                                                                 | Minified Node ESM |     Gzip |
| --------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------: | -------: |
| Native TypeScript                       | Inject a promise-returning sender, classify unknown errors, bound attempts with an abort signal |             288 B |    217 B |
| [Effect](https://effect.website/) 4.2.1 | Provide a Context service, use typed failure, timeout, retry and match at the edge              |          97,557 B | 34,260 B |

These are isolated esbuild 0.28.2 bundles of the workflow with the sender injected. They measure neither browser weight nor end-to-end speed. The native timeout depends on a cooperative transport. Effect provides structured interruption and a clearer failure channel. Its service graph, layers, test clock, scopes, tracing and concurrency controls would be valuable for a long-running process coordinating multiple fallible resources.

Orion already has one connection lifetime per operation, Zod configuration and durable Trigger.dev retries. A second runtime would introduce another error, resource and testing model for contributors. Keep native TypeScript, named functions and explicit outcomes here. Revisit Effect if workers start coordinating concurrent, cancellable steps across several services. Do not copy the experiment's retry loop into the production sender.

## Select tools for the actual boundary

- [Neon's WebSocket client](https://neon.com/docs/serverless/serverless-driver) supports interactive transactions. Writes can branch after locking an owner. Drizzle 0.45 uses `drizzle-zod` for projections. Evaluate [the bundled Zod integration](https://orm.drizzle.team/docs/zod) when moving to Drizzle 1.x. Avoid exposing the persistence schema as a response.
- [React Compiler](https://nextjs.org/docs/app/api-reference/config/next-config-js/reactCompiler) is enabled for both UI apps. Profile render costs before adding manual memoization. [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation) owns interactive server state. Use request-scoped prefetching where the user needs a live list.
- [T3 Env](https://env.t3.gg/docs/nextjs) is useful for a Next-only environment. The API, migrations and worker need different subsets and start at different times. Small Zod readers validate only the configuration each entry point consumes.
- [Axiom](https://axiom.co/docs/guides/javascript) and [PostHog](https://posthog.com/docs/libraries/node) receive allowlisted server events. Introduce [OpenTelemetry](https://opentelemetry.io/docs/languages/js/) application spans when a real collector and cross-service tracing requirements justify the extra instrumentation.
- Use [typed ESLint](https://typescript-eslint.io/getting-started/typed-linting/), [Knip](https://knip.dev/guides/configuring-project-files) and [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) for different checks. TypeScript 6.0.3 stays inside the peer ranges of Astro Check and typescript-eslint. Upgrade together when those ranges admit TypeScript 7. Starlight 0.43.3 uses Satteri 0.4. The workspace pins its MDX dependency to 8.1.6 until that peer changes.
- [Dependabot](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference) groups routine dependency updates. [Renovate](https://docs.renovatebot.com/) becomes attractive if custom release scheduling is needed. [Changesets](https://github.com/changesets/changesets) becomes useful if libraries are published independently.
- [Vitest projects](https://vitest.dev/guide/projects) separate fast checks from real PostgreSQL. Compose shares the developer setup with CI. Consider [Testcontainers](https://node.testcontainers.org/modules/postgresql/) for a database version matrix, [MSW](https://mswjs.io/docs/) for reusable HTTP scenarios and [Storybook](https://storybook.js.org/docs/get-started/frameworks/nextjs-vite) when several teams consume the component library.

## Patterns worth reading

The [Cal.com query client](https://github.com/calcom/cal.com/blob/ae027bb70e694e2d2c44569f398d6cbcee0389b1/apps/web/app/_trpc/query-client.ts) separates retryable reads from authorization errors. [Dub](https://github.com/dubinc/dub/blob/d491d094ff6d0285916338ce9df27a21690df4e8/apps/web/lib/swr/use-workspace.ts) makes scope part of the cache key. [Midday](https://github.com/midday-ai/midday/blob/51587319f26a0ffaa9dfccab1920373cb65689b7/apps/dashboard/src/trpc/server.tsx) shows request-scoped state. Those patterns also work with Orion's smaller HTTP client.

Compare [Papermark](https://github.com/mfts/papermark), [Documenso](https://github.com/documenso/documenso) and [create-t3-app](https://github.com/t3-oss/create-t3-app) when deciding whether a feature deserves its own package. Orion extracts shared code and provider boundaries. It keeps application-specific screens in their app. The [Turborepo example](https://github.com/vercel/turborepo/tree/main/examples/basic) and [Vercel's Stripe example](https://github.com/vercel/next.js/tree/canary/examples/with-stripe-typescript) are good starting points for output caching and raw webhook verification.
