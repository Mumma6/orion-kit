"use client";
import { useQuery } from "@tanstack/react-query";
import { statuses, type TaskPage, type TaskQuery } from "@workspace/contracts/tasks";
import { Button } from "@workspace/ui/button";
import { cn } from "@workspace/ui/cn";
import { Input } from "@workspace/ui/input";
import { ArrowRight, ChevronLeft, ChevronRight, ListChecks, Search } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { requestMessage } from "../session/message";
import { useWorkspace } from "../session/workspace";
import { completion, taskUrl } from "./presentation";
import { taskOptions } from "./queries";
import { StatusLabel } from "./status-label";
import { TaskEditor } from "./task-editor";
import { TaskRow } from "./task-row";

function Overview({ data }: { data: TaskPage }) {
  const active = data.total - data.counts.cancelled;
  return (
    <section className="stellar rounded-3xl p-6 sm:px-8 sm:py-9">
      <p className="text-xs font-medium tracking-widest text-violet-100 uppercase">Your progress</p>
      <h2 className="progress-title">{completion(data)}% complete</h2>
      <p className="mt-2 text-sm text-violet-100">
        {data.counts.completed} of {active} active tasks complete
      </p>
    </section>
  );
}

function Filters({ query }: { query: TaskQuery }) {
  return (
    <Form action="/dashboard/tasks" role="search" className="flex items-center gap-2">
      <Input
        key={query.q}
        type="search"
        name="q"
        maxLength={120}
        aria-label="Search tasks"
        defaultValue={query.q}
        placeholder="Search tasks"
      />
      {query.status !== "all" && <input type="hidden" name="status" value={query.status} />}
      <Button type="submit" variant="outline">
        <Search />
        Search
      </Button>
    </Form>
  );
}

function Pagination({ data, query }: { data: TaskPage; query: TaskQuery }) {
  const last = Math.max(1, Math.ceil(data.filtered / data.pageSize));
  if (last === 1 && data.page === 1) return null;
  return (
    <nav
      className="flex items-center justify-between gap-2 border-t pt-4 text-sm"
      aria-label="Task pages"
    >
      {data.page > 1 ? (
        <Link className="link" href={taskUrl({ ...query, page: Math.min(data.page - 1, last) })}>
          <ChevronLeft className="inline size-4" />
          Previous
        </Link>
      ) : (
        <span />
      )}
      <p className="text-muted-foreground">
        Page {data.page} of {last}
      </p>
      {data.page < last ? (
        <Link className="link" href={taskUrl({ ...query, page: data.page + 1 })}>
          Next
          <ChevronRight className="inline size-4" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

function Empty({ empty }: { empty: boolean }) {
  return (
    <div className="grid justify-items-center gap-2 py-12 text-center">
      <span className="mb-3 rounded-2xl bg-accent p-3 text-accent-foreground">
        <ListChecks />
      </span>
      <h3 className="section-title">{empty ? "No tasks yet" : "No matching tasks"}</h3>
      {empty ? (
        <p className="text-sm text-muted-foreground">Choose New task to add your first item.</p>
      ) : (
        <Link href={taskUrl()} className="link">
          Show all tasks
        </Link>
      )}
    </div>
  );
}

export function TaskBoard({ query, overview }: { query: TaskQuery; overview: boolean }) {
  const { api, viewer } = useWorkspace();
  const { data, error, refetch } = useQuery(taskOptions(api, viewer.id, query));
  const filtered = query.status !== "all" || Boolean(query.q);
  return (
    <div className="grid min-w-0 gap-5 sm:gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="title min-w-0 wrap-anywhere">
          {overview ? `Hello, ${viewer.name}` : "Tasks"}
        </h1>
        <TaskEditor />
      </header>
      {error && (
        <div
          role="alert"
          className="panel flex flex-wrap items-center justify-between gap-3 p-5 text-danger"
        >
          <p>{requestMessage(error)}</p>
          <Button variant="outline" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )}
      {!data && !error && (
        <p role="status" className="panel p-6 motion-safe:animate-pulse">
          Loading tasks…
        </p>
      )}
      {data && (
        <>
          {overview && <Overview data={data} />}
          <nav aria-label="Task status" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {statuses.map((status) => (
              <Link
                key={status}
                href={taskUrl({ status, q: query.q })}
                aria-current={query.status === status ? "page" : undefined}
                prefetch={false}
                className={cn(
                  "panel grid gap-2 p-4 hover:border-ring",
                  query.status === status && "border-ring bg-accent",
                )}
              >
                <StatusLabel status={status} />
                <span className="font-display text-2xl font-medium tabular-nums">
                  {data.counts[status]}
                </span>
              </Link>
            ))}
          </nav>
          <section className="panel min-w-0 px-3 py-5 sm:p-6">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3 px-1">
              <h2 className="section-title">
                {overview
                  ? "Recent tasks"
                  : `${data.filtered} ${data.filtered === 1 ? "task" : "tasks"}`}
              </h2>
              {(overview || filtered) && (
                <Link className="link inline-flex items-center gap-2 text-sm" href={taskUrl()}>
                  {overview ? "View all" : "Clear filters"} <ArrowRight size={15} />
                </Link>
              )}
            </div>
            {!overview && (
              <div className="my-4 px-1">
                <Filters query={query} />
              </div>
            )}
            {data.items.length === 0 ? (
              <Empty empty={data.total === 0} />
            ) : (
              <ul className="tasklist divide-y">
                {(overview ? data.items.slice(0, 4) : data.items).map((task) => (
                  <TaskRow key={task.id} task={task} />
                ))}
              </ul>
            )}
            {!overview && <Pagination data={data} query={query} />}
          </section>
        </>
      )}
    </div>
  );
}
