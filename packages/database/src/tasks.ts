import { and, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { createSelectSchema } from "drizzle-zod";
import { profileInput } from "@workspace/contracts/account";
import { entitlement, plans } from "@workspace/contracts/billing";
import { problem } from "@workspace/contracts/errors";
import {
  pageSize,
  taskSchema,
  type Task,
  type TaskInput,
  type TaskChange,
  type TaskPage,
  type TaskQuery,
} from "@workspace/contracts/tasks";
import type { Database, Transaction } from "./client";
import { billing, preferences, tasks, users } from "./schema";

const projection = {
  id: tasks.id,
  revision: tasks.revision,
  title: tasks.title,
  description: tasks.description,
  status: tasks.status,
  dueDate: tasks.dueDate,
  createdAt: tasks.createdAt,
  updatedAt: tasks.updatedAt,
};

const toTask = createSelectSchema(tasks)
  .omit({ userId: true, completedAt: true })
  .transform(({ description, dueDate, createdAt, updatedAt, ...task }) => ({
    ...task,
    description: description ?? "",
    due: dueDate?.toISOString().slice(0, 10) ?? null,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  }))
  .pipe(taskSchema);

function filters(userId: string, { status, q }: TaskQuery) {
  // Search for literal characters, including PostgreSQL's LIKE wildcards.
  const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  return and(
    eq(tasks.userId, userId),
    status === "all" ? undefined : eq(tasks.status, status),
    q ? or(ilike(tasks.title, pattern), ilike(tasks.description, pattern)) : undefined,
  );
}

const countWhere = (condition: SQL) => sql`count(*) filter (where ${condition})`.mapWith(Number);

async function taskSummary(tx: Transaction, userId: string, match: SQL | undefined) {
  const [profile] = await tx
    .select({ timezone: preferences.timezone })
    .from(preferences)
    .where(eq(preferences.userId, userId));
  const zone = profileInput.shape.timezone.catch("UTC").parse(profile?.timezone);
  // Calendar boundaries use the owner's local midnight. Task columns store UTC without an offset.
  const week = sql`(select date_trunc('week', now(), ${zone}) at time zone 'UTC')`;
  const month = sql`(select date_trunc('month', now(), ${zone}) at time zone 'UTC')`;
  const now = sql`(select now() at time zone 'UTC')`;
  const groups = await tx
    .select({
      status: tasks.status,
      n: count(),
      filtered: match ? countWhere(match) : count(),
      createdThisWeek: countWhere(sql`${tasks.createdAt} between ${week} and ${now}`),
      createdThisMonth: countWhere(sql`${tasks.createdAt} between ${month} and ${now}`),
      completedThisWeek: countWhere(
        sql`${tasks.status} = 'completed' and ${tasks.completedAt} between ${week} and ${now}`,
      ),
    })
    .from(tasks)
    .where(eq(tasks.userId, userId))
    .groupBy(tasks.status);

  const counts: TaskPage["counts"] = { todo: 0, "in-progress": 0, completed: 0, cancelled: 0 };
  const activity = { createdThisWeek: 0, completedThisWeek: 0, createdThisMonth: 0 };
  let total = 0;
  let filtered = 0;
  for (const group of groups) {
    counts[group.status] = group.n;
    total += group.n;
    filtered += group.filtered;
    activity.createdThisWeek += group.createdThisWeek;
    activity.completedThisWeek += group.completedThisWeek;
    activity.createdThisMonth += group.createdThisMonth;
  }
  return { counts, activity, total, filtered };
}

export async function listTasks(db: Database, userId: string, query: TaskQuery): Promise<TaskPage> {
  return db.transaction(
    async (tx) => {
      const match = filters(userId, query);
      const summary = await taskSummary(tx, userId, match);
      const page = Math.min(query.page, Math.max(1, Math.ceil(summary.filtered / pageSize)));
      const rows = await tx
        .select(projection)
        .from(tasks)
        .where(match)
        .orderBy(desc(tasks.createdAt), desc(tasks.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize);
      return { items: toTask.array().parse(rows), ...summary, page, pageSize };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}

async function requireCapacity(tx: Transaction, userId: string) {
  // Lock before counting. Under READ COMMITTED the next statement sees the previous writer's commit.
  const [owner] = await tx
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, userId))
    .for("update");
  if (!owner) throw problem(401, "Sign in again.");
  const [subscription] = await tx
    .select({
      plan: billing.plan,
      status: billing.status,
      periodEnd: billing.periodEnd,
      customerVerified: billing.customerVerified,
    })
    .from(billing)
    .where(eq(billing.userId, userId));
  const { limit } = plans[entitlement(subscription)];
  if (Number.isFinite(limit) && (await tx.$count(tasks, eq(tasks.userId, userId))) >= limit)
    throw problem(403, "Task limit reached. Delete a task or change your plan.");
}

function values(input: TaskInput) {
  return {
    title: input.title,
    description: input.description,
    status: input.status,
    dueDate: input.due ? new Date(input.due + "T00:00:00.000Z") : null,
  };
}

export async function createTask(db: Database, userId: string, input: TaskInput): Promise<Task> {
  return db.transaction(
    async (tx) => {
      await requireCapacity(tx, userId);
      const [row] = await tx
        .insert(tasks)
        .values({
          userId,
          ...values(input),
          completedAt: input.status === "completed" ? new Date() : null,
        })
        .returning(projection);
      return toTask.parse(row);
    },
    { isolationLevel: "read committed" },
  );
}

const owned = (userId: string, id: number) => and(eq(tasks.userId, userId), eq(tasks.id, id));
const unavailable = () => problem(404, "Task no longer available.");

export async function updateTask(
  db: Database,
  userId: string,
  id: number,
  input: TaskChange,
): Promise<Task> {
  const editing = "revision" in input;
  const [row] = await db
    .update(tasks)
    .set({
      ...(editing ? values(input) : { status: input.status }),
      revision: sql`${tasks.revision}+1`,
      completedAt:
        input.status === "completed"
          ? sql`coalesce(${tasks.completedAt}, now() at time zone 'UTC')`
          : null,
      updatedAt: new Date(),
    })
    .where(and(owned(userId, id), editing ? eq(tasks.revision, input.revision) : undefined))
    .returning(projection);
  if (!row) {
    if (editing && (await db.$count(tasks, owned(userId, id))))
      throw problem(409, "This task changed. Reopen it before saving.");
    throw unavailable();
  }
  return toTask.parse(row);
}

export async function deleteTask(db: Database, userId: string, id: number): Promise<void> {
  const [deleted] = await db.delete(tasks).where(owned(userId, id)).returning({ id: tasks.id });
  if (!deleted) throw unavailable();
}
