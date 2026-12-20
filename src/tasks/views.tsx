import {
  ArrowRight,
  ChartNoAxesColumn,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleCheck,
  CircleDashed,
  CircleX,
  LayoutDashboard,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Dialog, Scene, type Viewer } from "../ui/layout.js";
import { labels, statuses, type list, type Task } from "./model.js";
import type { membership } from "../billing/plans.js";

type Data = Awaited<ReturnType<typeof list>>;
const icons = {
  todo: Circle,
  "in-progress": CircleDashed,
  completed: CircleCheck,
  cancelled: CircleX,
};
const home = "/dashboard/tasks";
export const navigation = [
  { label: "Overview", href: "/dashboard", icon: <LayoutDashboard /> },
  { label: "Tasks", href: home, icon: <ListChecks /> },
  { label: "Insights", href: "/dashboard/analytics", icon: <ChartNoAxesColumn /> },
];
export function Status({ value }: { value: Task["status"] }) {
  const Icon = icons[value];
  return (
    <span className={`status ${value}`}>
      <Icon size={16} />
      {labels[value]}
    </span>
  );
}
function Fields({ task, initial }: { task?: Task; initial?: string }) {
  return (
    <>
      <label>
        Title
        <input
          name="title"
          required
          maxLength={255}
          defaultValue={task?.title}
          placeholder="What needs doing?"
        />
      </label>
      <label>
        Description
        <textarea
          name="description"
          rows={3}
          maxLength={1000}
          defaultValue={task?.description ?? ""}
        />
      </label>
      <div className="pair">
        <label>
          Status
          <select name="status" defaultValue={task?.status ?? initial}>
            {statuses.options.map((s) => (
              <option key={s} value={s}>
                {labels[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input name="due" type="date" defaultValue={task?.due ?? ""} />
        </label>
      </div>
    </>
  );
}
function TaskRow({ task, back }: { task: Task; back: string }) {
  const edit = `edit-${task.id}`,
    del = `delete-${task.id}`;
  return (
    <li>
      <div className="taskTitle">
        <strong>{task.title}</strong>
        {task.description && <small>{task.description}</small>}
      </div>
      <span className="date">{task.due && <time dateTime={task.due}>{task.due}</time>}</span>
      <Status value={task.status} />
      <div className="row">
        <button
          className="icon ghost"
          data-open={edit}
          type="button"
          aria-label={`Edit ${task.title}`}
        >
          <Pencil />
        </button>
        <button
          className="icon ghost"
          data-open={del}
          type="button"
          aria-label={`Delete ${task.title}`}
        >
          <Trash2 />
        </button>
      </div>
      <Dialog id={edit} title="Edit task">
        <form action={`${home}/${task.id}/edit${back}`} method="post">
          <Fields task={task} />
          <button className="primary" type="submit">
            Save changes
          </button>
        </form>
      </Dialog>
      <Dialog id={del} title="Delete task?">
        <p>“{task.title}” will be permanently deleted.</p>
        <form action={`${home}/${task.id}/delete${back}`} method="post">
          <button type="button" data-close="">
            Keep task
          </button>
          <button type="submit" className="danger">
            Delete task
          </button>
        </form>
      </Dialog>
    </li>
  );
}
function progress(data: Data) {
  const active = data.total - data.counts.cancelled;
  return active ? Math.round((100 * data.counts.completed) / active) : 0;
}
function Summary({ data }: { data: Data }) {
  return (
    <div className="summary">
      {statuses.options.map((s) => (
        <a href={`${home}?status=${s}`} key={s}>
          <Status value={s} />
          <b>{data.counts[s]}</b>
        </a>
      ))}
    </div>
  );
}
function filters(page: number, status?: string) {
  return `?page=${page}${status ? `&status=${status}` : ""}`;
}
export function Tasks({
  viewer,
  path,
  data,
  plan,
  initial,
}: {
  viewer: Viewer;
  path: string;
  data: Data;
  plan: Awaited<ReturnType<typeof membership>>;
  initial: string;
}) {
  const overview = path === "/dashboard";
  if (path === "/dashboard/analytics")
    return (
      <>
        <h1>Insights</h1>
        <p>All {data.total} tasks in your workspace</p>
        <Summary data={data} />
        <section className="box">
          <h2>Completion rate</h2>
          <p>{progress(data)}% of non-cancelled tasks are complete.</p>
          <progress max="100" value={progress(data)} aria-label="Completion rate" />
          <p>Cancelled tasks still count toward storage. Delete them to free up space.</p>
        </section>
      </>
    );
  const full = data.total >= plan.limit;
  const back = filters(data.page, data.status);
  return (
    <>
      <div className="row spread">
        <div>
          <p className="kicker">{overview ? "Overview" : "Workspace"}</p>
          <h1>{overview ? `Hello, ${viewer.name.split(" ")[0] || "there"}` : "My tasks"}</h1>
        </div>
        <button className="primary" data-open="create" type="button" disabled={full}>
          <Plus />
          New task
        </button>
      </div>
      {full && (
        <p role="status">
          You’ve used all {plan.limit} task slots. Delete a task or{" "}
          <a href="/dashboard/billing">review billing</a>.
        </p>
      )}
      <Dialog id="create" title="New task">
        <form action={home} method="post">
          <Fields initial={initial} />
          <button type="submit" className="primary">
            Create task
          </button>
        </form>
      </Dialog>
      {overview ? (
        <>
          <section className="banner">
            <Scene />
            <div>
              <p className="kicker">Your progress</p>
              <h2>{data.total ? `${progress(data)}% complete` : "A fresh start"}</h2>
              <p>
                {data.total
                  ? `${data.counts.todo + data.counts["in-progress"]} open tasks · ${data.counts.completed} completed`
                  : "Create a task to start tracking progress."}
              </p>
            </div>
          </section>
          <Summary data={data} />
          <div className="row spread">
            <h2>Recent tasks</h2>
            <a href={home}>
              View all <ArrowRight />
            </a>
          </div>
        </>
      ) : (
        <nav className="tabs" aria-label="Filter tasks">
          {[undefined, ...statuses.options].map((s) => (
            <a
              key={s ?? "all"}
              href={home + filters(1, s)}
              aria-current={data.status === s ? "page" : undefined}
            >
              {s ? labels[s] : "All"} <span>{s ? data.counts[s] : data.total}</span>
            </a>
          ))}
        </nav>
      )}
      {data.items.length ? (
        <ul className="tasklist">
          {data.items.map((task) => (
            <TaskRow key={task.id} task={task} back={back} />
          ))}
        </ul>
      ) : (
        <div className="empty">
          <ListChecks size={34} />
          <h2>{data.status ? "No matching tasks" : "No tasks yet"}</h2>
          {data.status ? (
            <a href={home}>Clear filter</a>
          ) : (
            <p>Use New task to add your first one.</p>
          )}
        </div>
      )}
      {!overview && (
        <div className="row spread pager">
          <small>
            {plan.name} · {data.total}
            {Number.isFinite(plan.limit) ? ` / ${plan.limit}` : ""} tasks
          </small>
          <nav>
            {data.page > 1 && (
              <a href={home + filters(data.page - 1, data.status)}>
                <ChevronLeft />
                Previous
              </a>
            )}{" "}
            Page {data.page} of {data.pages}
            {data.page < data.pages && (
              <a href={home + filters(data.page + 1, data.status)}>
                Next
                <ChevronRight />
              </a>
            )}
          </nav>
        </div>
      )}
    </>
  );
}
export function Example() {
  return (
    <div className="example">
      <div className="row spread">
        <strong>
          <ListChecks /> My tasks
        </strong>
        <small>Example</small>
      </div>
      <ul className="tasklist">
        {(
          [
            ["Sketch the onboarding flow", "completed"],
            ["Connect PostgreSQL", "in-progress"],
            ["Invite the first tester", "todo"],
          ] as const
        ).map(([title, status]) => (
          <li key={title}>
            <strong>{title}</strong>
            <Status value={status} />
          </li>
        ))}
      </ul>
    </div>
  );
}
