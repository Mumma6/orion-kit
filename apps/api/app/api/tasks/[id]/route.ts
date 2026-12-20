import { z } from "zod";
import { taskChange, taskSchema } from "@workspace/contracts/tasks";
import { deleteTask, updateTask } from "@workspace/database/tasks";
import { body, validate } from "../../../../http/body";
import { authenticated } from "../../../../http/route";
const taskId = (id: string) =>
  validate(
    id,
    z
      .string()
      .regex(/^[1-9]\d*$/)
      .transform(Number)
      .pipe(z.int().max(2147483647)),
  );
export const PATCH = authenticated<{ id: string }>(async ({ db, actor, request, params }) => {
  const updated = await updateTask(
    db,
    actor.id,
    taskId(params.id),
    await body(request, taskChange),
  );
  return Response.json(taskSchema.parse(updated));
});
export const DELETE = authenticated<{ id: string }>(async ({ db, actor, params }) => {
  await deleteTask(db, actor.id, taskId(params.id));
  return Response.json({ ok: true });
});
