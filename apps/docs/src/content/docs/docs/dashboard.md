---
title: Dashboard and Tasks
description: Trace one task through the App Router, typed API and query cache. Adapt the UI or replace the example feature.
---

## Try the workflow

Open **Tasks**, create a task and choose **In progress**. Select the corresponding status card and search for part of its title. The URL now records the filter and search. Reload it, then mark the task complete. It leaves the filtered list and the status counts update. **Insights** uses all your tasks, even when the list is filtered.

## Follow one read

1. `apps/app/app/dashboard/tasks/page.tsx` passes the URL inputs to `features/tasks/screen.tsx`. Each private page calls `requireSession()`. Its request-scoped cache avoids a second session read when the layout runs too.
2. The screen creates a fresh server query client, prefetches the typed API request and hydrates `TaskBoard`. Only serializable task data crosses this boundary. The session cookie stays out of browser JavaScript.
3. `features/tasks/queries.ts` supplies the same options on both sides. The browser uses a relative URL. A Next.js rewrite forwards it to the independent API. TanStack Query passes an abort signal to the client.

```ts
export const taskKeys = (actor: string) => ["tasks", actor] as const;

export function taskOptions(api: ReturnType<typeof createClient>, actor: string, query: TaskQuery) {
  return queryOptions({
    queryKey: [...taskKeys(actor), query],
    queryFn: ({ signal }) => api.tasks.list(query, signal),
  });
}
```

The query contains `page`, `q` and `status`. Including the actor separates account caches. The API checks the expected actor against the authenticated session on scoped requests. Sign-out clears the local cache. Other tabs receive a storage event and reload. If storage is unavailable, the next rejected request still triggers a session check.

## Follow one edit

`task-editor.tsx` uses React Hook Form and the shared `taskInput` schema. A failed submission leaves the draft open. The completion toggle in `task-row.tsx` draws its pending status from the mutation variables. On failure it returns to the last server value. Invalidating the actor prefix refreshes active lists and marks other pages stale. Counts and limits always come from the API.

## Design a new screen

Keep page assembly and session checks in `app/dashboard`. Put feature-specific forms, query options and presentation rules alongside each other in `features`. A read-only view such as Insights can use the typed API directly in a Server Component.

Use the shadcn source components in `packages/ui/src` through explicit exports such as `@workspace/ui/button`. Shared tokens live in `styles.css`. Keep dashboard-specific styles in `apps/app/app/globals.css`. Use a labeled field for each input, give icon buttons accessible names and let Radix restore focus after a dialog closes. Check keyboard operation, narrow screens and both color schemes.

## Extend the example

To add priority, start with a backwards-compatible database migration. Update the Drizzle projection and write values in `packages/database/src/tasks.ts`, then update `taskInput` and its derived response schema in `packages/contracts/src/tasks.ts`. Include the revision when editing. The completion toggle sends only status, so it leaves other fields unchanged. If priority becomes a filter, add it to `taskQuery`, the API query parser, the database predicate and `presentation.ts`. Test that the generated URL and query key preserve the new value.

## Remove the example

1. Replace the overview, remove the tasks and analytics routes and update the sidebar. Remove the default status control and the corresponding account contract and profile mapping. Update plan limits and billing copy for your product.
2. Remove `features/tasks`, `apps/api/app/api/tasks`, the client methods and unused contract and database exports. Replace the example seed, analytics labels and tests with your own workflow.
3. Keep deployed migrations intact. Retire the old table and preference column in a later migration only after handling existing data and older clients.
4. Run `pnpm check`, `pnpm test:integration` and `pnpm test:e2e` with the local test setup. Include a second account, a rejected edit and a keyboard-only journey.
