---
title: Trace a task
description: Read a complete feature from the form through the API and back.
---

## 1. Start with the payload

`packages/contracts/src/tasks.ts` defines the editable fields. This is a real POST body for `/api/tasks`.

```json
{ "title": "Plan release", "description": "QA", "due": null, "status": "todo" }
```

The strict input rejects unknown fields, including `userId`. A date represents a calendar day. The schema accepts an ISO date or null. Timestamps on stored records cross the wire separately as UTC instants.

## 2. Open the dashboard

The dashboard layout and private pages call `requireSession`. React's request cache avoids repeating the same identity read. A new workspace creates its own QueryClient. See `apps/app/features/tasks/queries.ts`.

```ts
export const taskKeys = (actor: string) => ["tasks", actor] as const;
```

The full key adds the parsed search, status and page. Navigating between filters changes the URL. The query function passes its abort signal to the typed client. Editing uses React Hook Form and the shared Zod resolver. Only the pending row shows its tentative completion state. On failure it returns to the server snapshot and announces an error. On settlement the feature invalidates all lists for that actor, including counts.

## 3. Cross the network

`packages/client/src/index.ts` sends JSON and the expected account ID. The latter is a stale-tab check. It conveys no privileges. `apps/api/http/route.ts` requires a trusted write origin, resolves the verified session and compares its ID to that header. The API returns 409 if the user has changed.

`apps/api/app/api/tasks/route.ts` validates the body and delegates to `createTask`. The transaction in `packages/database/src/tasks.ts` locks the owner before evaluating plan capacity. A concurrent insert cannot silently exceed the limit. The projection lists only public columns and Drizzle Zod converts values to the wire shape. `taskSchema` validates the result at the API and again at the client.

## 4. Check failure paths

Try two accounts. An update with the other account's ID in the header must fail with 409. An update with your own header and another account's task ID must return 404. See `e2e/api.spec.ts`. The Playwright journey also interrupts a single edit and tests recovery after session revocation.

The list uses eight rows per page. Counts and activity span the account, independent of filters. Weekly activity begins Monday at midnight in the saved time zone. Monthly activity begins on the first. Missing or unsupported legacy zones use UTC. A completed task keeps its first completion time until reopened.

## 5. Try concurrent edits

Open the same task in two tabs. Save a new title in one, then submit an older draft from the other. The full edit must carry its original `revision`. The update predicate compares that value and owner ID atomically. A stale revision yields 409. Reopen the task to inspect the new version before saving again.

The completion button sends only `{"status":"completed"}`. That operation increments the revision and changes the status and timestamps without writing cached notes, titles or due dates.
