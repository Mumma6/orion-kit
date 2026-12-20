import { queryOptions } from "@tanstack/react-query";
import type { createClient } from "@workspace/client";
import type { TaskQuery } from "@workspace/contracts/tasks";

export const taskKeys = (actor: string) => ["tasks", actor] as const;

export function taskOptions(api: ReturnType<typeof createClient>, actor: string, query: TaskQuery) {
  return queryOptions({
    queryKey: [...taskKeys(actor), query],
    queryFn: ({ signal }) => api.tasks.list(query, signal),
  });
}
