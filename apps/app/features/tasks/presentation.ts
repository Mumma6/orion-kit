import { taskQuery, type Status, type TaskPage, type TaskQuery } from "@workspace/contracts/tasks";

export const labels = {
  todo: "To do",
  "in-progress": "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
} satisfies Record<Status, string>;

export function completion({ counts, total }: Pick<TaskPage, "total" | "counts">) {
  const active = total - counts.cancelled;
  return active === 0 ? 0 : Math.round((100 * counts.completed) / active);
}

export function parseFilters(params: Record<string, string | string[] | undefined>) {
  const { page, status, q } = params;
  const parsed = taskQuery.safeParse({ page, status, q });
  return parsed.success ? parsed.data : taskQuery.parse({});
}

export function taskUrl({ page, q, status }: Partial<TaskQuery> = {}) {
  const params = new URLSearchParams();
  if (page && page > 1) params.set("page", String(page));
  if (status && status !== "all") params.set("status", status);
  if (q) params.set("q", q);
  return params.size ? `/dashboard/tasks?${params}` : "/dashboard/tasks";
}
