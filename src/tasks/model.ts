import type { Pool } from "pg";
import { z } from "zod";
import { Problem, transaction } from "../db.js";
import { membership } from "../billing/plans.js";

export const statuses = z.enum(["todo", "in-progress", "completed", "cancelled"]);
export const labels = {
  todo: "To do",
  "in-progress": "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};
export const input = z.strictObject({
  title: z.string().trim().min(1, "Enter a title.").max(255),
  description: z.string().trim().max(1000).default(""),
  status: statuses.optional(),
  due: z.union([z.literal(""), z.iso.date()]).default(""),
});
export const listQuery = z.object({
  status: statuses.optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
});
const task = z.strictObject({
  id: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  status: statuses,
  due: z.string().nullable(),
});
export type Task = z.infer<typeof task>;
export const pageSize = 8;
export async function list(pool: Pool, user: string, query: z.infer<typeof listQuery>) {
  return transaction(pool, async (db) => {
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const stats = await db.query(
      "SELECT status,count(*)::int AS n FROM tasks WHERE user_id=$1 GROUP BY status",
      [user],
    );
    const counts = { todo: 0, "in-progress": 0, completed: 0, cancelled: 0 };
    for (const row of stats.rows) counts[statuses.parse(row.status)] = z.int().parse(row.n);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const pages = Math.max(1, Math.ceil((query.status ? counts[query.status] : total) / pageSize));
    const page = Math.min(query.page, pages);
    const values = [user, pageSize, (page - 1) * pageSize];
    const result = await db.query(
      `SELECT id,title,description,status,to_char(due_date,'YYYY-MM-DD') AS due
 FROM tasks WHERE user_id=$1 ${query.status ? "AND status=$4" : ""} ORDER BY created_at DESC,id DESC LIMIT $2 OFFSET $3`,
      query.status ? [...values, query.status] : values,
    );
    return {
      items: task.array().parse(result.rows),
      counts,
      total,
      page,
      pages,
      status: query.status,
    };
  });
}
export async function create(pool: Pool, user: string, body: unknown) {
  const data = input.parse(body);
  return transaction(pool, async (db) => {
    // Lock first. READ COMMITTED gives the next count a fresh snapshot after a waiting writer commits.
    const owner = await db.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [user]);
    if (!owner.rowCount) throw new Problem(401, "Sign in again.");
    const { limit } = await membership(db, user);
    const count = await db.query("SELECT count(*)::int AS n FROM tasks WHERE user_id=$1", [user]);
    if (count.rows[0].n >= limit)
      throw new Problem(409, "Task limit reached. Delete a task or change your plan.");
    const pref = await db.query(
      "SELECT default_task_status FROM user_preferences WHERE user_id=$1",
      [user],
    );
    const status = data.status ?? statuses.catch("todo").parse(pref.rows[0]?.default_task_status);
    const result = await db.query(
      `INSERT INTO tasks(user_id,title,description,status,due_date,completed_at)
 VALUES($1,$2,$3,$4,nullif($5,'')::date,CASE WHEN $4::task_status='completed' THEN now() END) RETURNING id`,
      [user, data.title, data.description, status, data.due],
    );
    return z.int().parse(result.rows[0].id);
  });
}
export async function edit(pool: Pool, user: string, id: number, body: unknown) {
  const data = input.required({ status: true }).parse(body);
  const result = await pool.query(
    `UPDATE tasks SET title=$3,description=$4,status=$5,due_date=nullif($6,'')::date,
 completed_at=CASE WHEN $5::task_status='completed' THEN coalesce(completed_at,now()) END,updated_at=now()
 WHERE user_id=$1 AND id=$2`,
    [user, id, data.title, data.description, data.status, data.due],
  );
  if (!result.rowCount) throw new Problem(404, "Task no longer available.");
}
export async function remove(pool: Pool, user: string, id: number) {
  const result = await pool.query("DELETE FROM tasks WHERE user_id=$1 AND id=$2", [user, id]);
  if (!result.rowCount) throw new Problem(404, "Task no longer available.");
}

export async function seedFeature(pool: Pool, user: string) {
  const existing = await pool.query("SELECT 1 FROM tasks WHERE user_id=$1 LIMIT 1", [user]);
  if (!existing.rowCount) await create(pool, user, { title: "Example · Customize your workspace" });
}
