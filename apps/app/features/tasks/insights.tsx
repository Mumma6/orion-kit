import { statuses, type TaskPage } from "@workspace/contracts/tasks";
import { Button } from "@workspace/ui/button";
import { cn } from "@workspace/ui/cn";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { completion, taskUrl } from "./presentation";
import { StatusLabel } from "./status-label";

const bars = {
  todo: "bg-slate-400",
  "in-progress": "bg-amber-500",
  completed: "bg-emerald-500",
  cancelled: "bg-slate-300 dark:bg-slate-500",
};

function Completion({ data }: { data: TaskPage }) {
  const progress = completion(data);
  return (
    <section className="panel grid justify-items-center gap-5 p-6 text-center">
      <h2 className="section-title">Completion rate</h2>
      <div
        className="grid size-44 place-items-center rounded-full p-3"
        style={{ background: `conic-gradient(var(--primary) ${progress}%, var(--muted) 0)` }}
      >
        <div className="grid size-full place-content-center rounded-full bg-card">
          <span className="font-display text-4xl font-semibold tracking-tight">{progress}%</span>
          <span className="mt-1 text-sm text-muted-foreground">
            {data.counts.completed} of {data.total - data.counts.cancelled}
          </span>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">Excludes cancelled tasks.</p>
    </section>
  );
}

function Breakdown({ data }: { data: TaskPage }) {
  return (
    <section className="panel grid gap-5 p-6">
      <h2 className="section-title">All tasks by status</h2>
      <nav className="grid gap-3" aria-label="View tasks by status">
        {statuses.map((status) => (
          <Link
            className="group grid gap-2 rounded-lg"
            key={status}
            href={taskUrl({ status })}
            prefetch={false}
          >
            <span className="flex items-center justify-between group-hover:underline">
              <StatusLabel status={status} />
              <span className="text-sm font-semibold tabular-nums">{data.counts[status]}</span>
            </span>
            <span aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
              <span
                className={cn("block h-full rounded-full", bars[status])}
                style={{ width: `${data.total ? (100 * data.counts[status]) / data.total : 0}%` }}
              />
            </span>
          </Link>
        ))}
      </nav>
    </section>
  );
}

function Activity({ activity, timezone }: { activity: TaskPage["activity"]; timezone: string }) {
  const metrics = [
    { label: "Created this week", value: activity.createdThisWeek },
    { label: "Completed this week", value: activity.completedThisWeek },
    { label: "Created this month", value: activity.createdThisMonth },
  ];
  return (
    <section className="panel grid gap-5 p-5 sm:p-7">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="section-title">Activity</h2>
        <p className="text-sm text-muted-foreground wrap-anywhere">
          {timezone.replaceAll("_", " ")}
        </p>
      </header>
      <dl className="grid gap-4 sm:grid-cols-3">
        {metrics.map(({ label, value }) => (
          <div className="flex items-center justify-between gap-1 sm:grid sm:items-end" key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="font-display text-2xl font-semibold tabular-nums sm:text-3xl">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Insights({ data, timezone }: { data: TaskPage; timezone: string }) {
  const dates = new Intl.DateTimeFormat("en-US", { timeZone: timezone, dateStyle: "medium" });
  return (
    <div className="grid min-w-0 gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title">Insights</h1>
        <Button asChild variant="outline">
          <Link href={taskUrl()}>
            View tasks <ArrowRight />
          </Link>
        </Button>
      </header>
      <Activity activity={data.activity} timezone={timezone} />
      <div className="grid gap-5 lg:grid-cols-[2fr_3fr]">
        <Completion data={data} />
        <Breakdown data={data} />
      </div>
      <section className="panel grid min-w-0 gap-3 p-5 sm:p-7">
        <h2 className="section-title">Recently created</h2>
        {data.total === 0 ? (
          <p className="text-sm text-muted-foreground">Create a task to start tracking activity.</p>
        ) : (
          <ul className="divide-y">
            {data.items.slice(0, 5).map((task) => (
              <li
                key={task.id}
                className="grid items-center gap-2 py-4 text-sm sm:grid-cols-[1fr_8rem_7rem]"
              >
                <strong className="font-medium wrap-anywhere">{task.title}</strong>
                <StatusLabel status={task.status} />
                <time
                  dateTime={task.createdAt}
                  className="text-xs text-muted-foreground sm:text-right"
                >
                  {dates.format(new Date(task.createdAt))}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
