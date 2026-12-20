import type { Pool } from "pg";
import { z } from "zod";
import { Problem } from "@workspace/database";
import type { Viewer } from "@workspace/ui/layout";
import type { membership } from "@workspace/payment/plans";
import { create, edit, list, listQuery, remove, statuses, labels } from "./model.js";
import { Tasks } from "./views.js";
export { navigation } from "./views.js";

async function defaultStatus(pool: Pool, user: string) {
  const row = await pool.query(
    "SELECT default_task_status FROM user_preferences WHERE user_id=$1",
    [user],
  );
  return statuses.catch("todo").parse(row.rows[0]?.default_task_status);
}
export async function featureSettings(pool: Pool, user: string) {
  return (
    <section className="box">
      <h2>Tasks</h2>
      <form action="/dashboard/default" method="post">
        <label>
          Default status
          <select name="status" defaultValue={await defaultStatus(pool, user)}>
            {statuses.options.map((s) => (
              <option key={s} value={s}>
                {labels[s]}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Save default</button>
      </form>
    </section>
  );
}
export async function featurePage(
  pool: Pool,
  user: string,
  viewer: Viewer,
  path: string,
  query: unknown,
  plan: Awaited<ReturnType<typeof membership>>,
) {
  const data = await list(pool, user, listQuery.parse(path === "/dashboard/tasks" ? query : {}));
  return (
    <Tasks
      data={data}
      path={path}
      viewer={viewer}
      plan={plan}
      initial={await defaultStatus(pool, user)}
    />
  );
}
export async function featureAction(
  pool: Pool,
  user: string,
  path: string,
  body: unknown,
  query: unknown,
) {
  const home = "/dashboard/tasks";
  if (path === "/dashboard/default") {
    const { status } = z.strictObject({ status: statuses }).parse(body);
    await pool.query(
      "INSERT INTO user_preferences(user_id,default_task_status) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET default_task_status=excluded.default_task_status, updated_at=now()",
      [user, status],
    );
    return "/dashboard/settings?saved=1";
  }
  if (path === home) {
    await create(pool, user, body);
    return home;
  }
  const match = /^\/dashboard\/tasks\/(\d+)\/(edit|delete)$/.exec(path);
  if (!match) throw new Problem(404, "Unknown action.");
  const id = z.coerce.number().int().positive().max(2147483647).parse(match[1]);
  const { status, page } = listQuery.parse(query);
  if (match[2] === "edit") await edit(pool, user, id, body);
  else {
    z.strictObject({}).parse(body);
    await remove(pool, user, id);
  }
  return `${home}?page=${page}${status ? `&status=${status}` : ""}`;
}
