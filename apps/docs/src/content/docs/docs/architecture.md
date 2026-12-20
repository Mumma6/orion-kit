---
title: Architecture
description: See which application owns a change and how the workspaces fit together.
---

## Four independent builds

```text
web ──┬──► docs
      └──► app
            │
  server or /api rewrite
            │
Stripe ──► api ──► Neon
            │       ▲
            ▼       │
         Trigger.dev
            │
            ▼
          Resend
```

**Web** prerenders the marketing page at build time. Its task example is ephemeral. **Docs** builds static Starlight pages with search. Both work with no secrets. **App** owns the browser, navigation and React Server Components. **API** owns the session, authorization and data. A consumer can make direct HTTP requests to the API. Browser forms use the dashboard origin to keep the session cookie first party.

## Who owns a change?

| Workspace         | Responsibility                                  | Start reading                       |
| ----------------- | ----------------------------------------------- | ----------------------------------- |
| contracts         | Public payloads, limits and failure types       | `src/tasks.ts`                      |
| client            | Fetch, cancellation and response validation     | `src/index.ts`                      |
| config            | Exact public origins and server-only settings   | `src/public.ts` and `src/server.ts` |
| database          | Schema, migrations and feature-specific queries | `src/schema.ts`                     |
| auth              | Better Auth session and credential policy       | `src/provider.ts`                   |
| email             | Templates, storage and delivery                 | `src/transport.ts`                  |
| jobs              | Trigger.dev tasks and recovery                  | `src/index.ts`                      |
| payment           | Stripe customer ownership and reconciliation    | `src/index.ts`                      |
| observability     | Bounded request events and analytics            | `src/index.ts`                      |
| ui                | Tokens, Radix primitives and themes             | `src/styles.css`                    |
| typescript-config | Shared strict compilation policy                | `base.json`                         |

Packages expose selected source entry points through `exports`. Next compiles them in the consuming app. Turborepo traverses package dependencies for type checks. Client code imports only the public surface. Keep persistence and provider code out of the rendering graph. Dependency Cruiser checks that rule and rejects cycles and imports across apps.

## Follow the boundaries

[Trace a task](/docs/tasks/) to see each validation step. [Review the data model](/docs/database/) for the transaction and upgrade path. [Change a feature](/docs/customize/) to work through the reverse direction.
