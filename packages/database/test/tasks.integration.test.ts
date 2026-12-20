import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { test, expect } from "vitest";
import { type TaskInput, taskPage, taskQuery, pageSize } from "@workspace/contracts/tasks";
import { plans } from "@workspace/contracts/billing";
import { withDatabase, localUrl, type Database } from "../src/client";
import { billing, preferences, tasks, users } from "../src/schema";
import { listTasks, createTask, updateTask, deleteTask } from "../src/tasks";

const url = localUrl(process.env.TEST_DATABASE_URL, "test");
const draft: TaskInput = {
  title: "Owner's task",
  description: "A 100% literal_under_score",
  due: "2028-02-29",
  status: "todo",
};
async function accounts(run: (db: Database, owner: string, other: string) => Promise<void>) {
  const owner = randomUUID(),
    other = randomUUID();
  await withDatabase(url, async (db) => {
    const ids = [owner, other];
    await db
      .insert(users)
      .values(ids.map((id) => ({ id, email: `${id}@example.org`, name: "Fixture" })));
    try {
      await run(db, owner, other);
    } finally {
      await db.delete(users).where(inArray(users.id, ids));
    }
  });
}

test("owner projection, status transitions and identical not-found errors for other users", () =>
  accounts(async (db, owner, other) => {
    const task = await createTask(db, owner, draft);
    expect(task).toMatchObject(draft);
    expect(task).not.toHaveProperty("userId");
    expect(task).not.toHaveProperty("completedAt");
    expect((await listTasks(db, other, taskQuery.parse({}))).total).toBe(0);
    await expect(
      updateTask(db, other, task.id, { ...draft, revision: task.revision }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(deleteTask(db, other, task.id)).rejects.toMatchObject({ status: 404 });
    const completed = async () => {
      const [row] = await db
        .select({ at: tasks.completedAt })
        .from(tasks)
        .where(eq(tasks.id, task.id));
      return row?.at;
    };
    await updateTask(db, owner, task.id, {
      ...draft,
      revision: task.revision,
      status: "completed",
      due: null,
    });
    const first = await completed();
    expect(first).toBeInstanceOf(Date);
    await updateTask(db, owner, task.id, {
      ...draft,
      revision: task.revision + 1,
      status: "completed",
      title: "Revised",
    });
    expect(await completed()).toEqual(first);
    await updateTask(db, owner, task.id, { status: "cancelled" });
    expect(await completed()).toBeNull();
    await deleteTask(db, owner, task.id);
    await expect(deleteTask(db, owner, task.id)).rejects.toMatchObject({ status: 404 });
  }));

test("bounded pages use a stable tie break, global totals, literal search and per-owner filters", () =>
  accounts(async (db, owner, other) => {
    const tie = new Date("2024-01-01T00:00:00Z");
    const ids = await db
      .insert(tasks)
      .values(
        Array.from({ length: pageSize + 1 }, (_, i) => ({
          userId: owner,
          title: `Task ${i + 1}`,
          createdAt: tie,
        })),
      )
      .returning({ id: tasks.id });
    const task = await createTask(db, owner, { ...draft, status: "cancelled" });
    await createTask(db, other, draft);
    const first = taskPage.parse(await listTasks(db, owner, taskQuery.parse({})));
    const last = await listTasks(db, owner, taskQuery.parse({ page: 100 }));
    expect(first.items).toHaveLength(pageSize);
    expect(last.page).toBe(2);
    expect([...first.items, ...last.items].map((t) => t.id)).toEqual([
      task.id,
      ...ids.map((t) => t.id).reverse(),
    ]);
    for (const q of ["%", "_", "LITERAL"]) {
      const filtered = await listTasks(db, owner, taskQuery.parse({ q }));
      expect(filtered.items).toEqual([task]);
      expect(filtered.filtered).toBe(1);
      expect(filtered.total).toBe(pageSize + 2);
      expect(filtered.counts).toEqual({
        todo: pageSize + 1,
        "in-progress": 0,
        completed: 0,
        cancelled: 1,
      });
    }
    expect(
      (await listTasks(db, owner, taskQuery.parse({ q: "literal", status: "todo" }))).filtered,
    ).toBe(0);
  }));

test("activity respects the owner's local calendar regardless of filters or other accounts", () =>
  accounts(async (db, owner, other) => {
    // Kiritimati uses UTC+14 year-round. Its Monday starts on Sunday in UTC.
    const offset = 14 * 60 * 60 * 1000;
    const local = new Date(Date.now() + offset);
    const year = local.getUTCFullYear(),
      month = local.getUTCMonth();
    const monday = local.getUTCDate() - ((local.getUTCDay() + 6) % 7);
    const weekStart = Date.UTC(year, month, monday) - offset;
    const monthStart = Date.UTC(year, month, 1) - offset;
    const created = [weekStart, weekStart - 1, monthStart, monthStart - 1];
    await db.insert(preferences).values({ userId: owner, timezone: "Pacific/Kiritimati" });
    await db
      .insert(tasks)
      .values(created.map((time) => ({ userId: owner, title: "Open", createdAt: new Date(time) })));
    await db.insert(tasks).values(
      [weekStart, weekStart - 1].map((time) => ({
        userId: owner,
        title: "Finished",
        status: "completed" as const,
        createdAt: new Date(0),
        completedAt: new Date(time),
      })),
    );
    await createTask(db, other, { ...draft, status: "completed" });

    const result = await listTasks(db, owner, taskQuery.parse({ status: "cancelled" }));
    expect(result.filtered).toBe(0);
    expect(result.total).toBe(6);
    expect(result.activity).toEqual({
      createdThisWeek: created.filter((start) => start >= weekStart).length,
      completedThisWeek: 1,
      createdThisMonth: created.filter((start) => start >= monthStart).length,
    });
  }));

test("only one concurrent insert consumes the final free slot and paid access requires a verified owner", () =>
  accounts(async (db, owner) => {
    const limit = plans.free.limit;
    await db
      .insert(tasks)
      .values(
        Array.from({ length: limit - 1 }, (_, i) => ({ userId: owner, title: `Task ${i + 1}` })),
      );
    const writes = await Promise.allSettled(
      Array.from({ length: 6 }, () =>
        withDatabase(url, (conn) => createTask(conn, owner, { ...draft, status: "cancelled" })),
      ),
    );
    expect(writes.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of writes)
      if (r.status === "rejected") expect(r.reason).toMatchObject({ status: 403 });
    expect(await db.$count(tasks, eq(tasks.userId, owner))).toBe(limit);
    await db.insert(billing).values({
      userId: owner,
      plan: "pro",
      status: "active",
      periodEnd: new Date(Date.now() + 60_000),
    });
    await expect(createTask(db, owner, draft)).rejects.toMatchObject({ status: 403 });
    await db.update(billing).set({ customerVerified: true }).where(eq(billing.userId, owner));
    expect(await createTask(db, owner, draft)).toMatchObject(draft);
    await db
      .update(billing)
      .set({ periodEnd: new Date(0) })
      .where(eq(billing.userId, owner));
    await expect(createTask(db, owner, draft)).rejects.toMatchObject({ status: 403 });
  }));

test("status changes preserve concurrent edits and historical text", () =>
  accounts(async (db, owner) => {
    const title = "   ";
    const description = "  " + "old".repeat(500) + "  ";
    await db.insert(tasks).values({ title, description, userId: owner });
    const page = await listTasks(db, owner, taskQuery.parse({}));
    const first = page.items[0];
    if (!first) throw Error("Legacy task missing");
    expect(first).toMatchObject({ title, description });
    const completed = await updateTask(db, owner, first.id, { status: "completed" });
    expect(completed).toMatchObject({ title, description });
    const changed = await updateTask(db, owner, first.id, {
      ...draft,
      revision: completed.revision,
    });
    await expect(
      updateTask(db, owner, first.id, { ...draft, title: "Stale", revision: completed.revision }),
    ).rejects.toMatchObject({ status: 409 });
    expect(await updateTask(db, owner, first.id, { status: "cancelled" })).toMatchObject({
      title: changed.title,
      description: changed.description,
      due: changed.due,
    });
  }));
