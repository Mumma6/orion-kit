import { taskInput, taskPage, taskQuery, taskSchema } from "@workspace/contracts/tasks";
import { createTask, listTasks } from "@workspace/database/tasks";
import { body, validate } from "../../../http/body";
import { authenticated } from "../../../http/route";

export const GET = authenticated(async ({ request, db, actor }) => {
  const query = validate(Object.fromEntries(new URL(request.url).searchParams), taskQuery);
  return Response.json(taskPage.parse(await listTasks(db, actor.id, query)));
});
export const POST = authenticated(async ({ request, db, actor }) => {
  const created = await createTask(db, actor.id, await body(request, taskInput));
  return Response.json(taskSchema.parse(created), { status: 201 });
});
