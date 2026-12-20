import { SessionBoundary } from "../session/workspace";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { requireSession } from "../session/server";
import { TaskBoard } from "./board";
import { parseFilters } from "./presentation";
import { taskOptions } from "./queries";

export type Filters = Record<string, string | string[] | undefined>;

export async function TaskScreen({ filters }: { filters?: Filters }) {
  const { api, viewer } = await requireSession();
  const query = parseFilters(filters ?? {});
  const cache = new QueryClient();
  await cache.prefetchQuery(taskOptions(api, viewer.id, query));
  return (
    <SessionBoundary actor={viewer.id}>
      <HydrationBoundary state={dehydrate(cache)}>
        <TaskBoard query={query} overview={!filters} />
      </HydrationBoundary>
    </SessionBoundary>
  );
}
