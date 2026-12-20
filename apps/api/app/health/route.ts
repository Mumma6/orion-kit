import { assertReady } from "@workspace/database/readiness";
import { route } from "../../http/route";
export const GET = route(async ({ db }) => {
  await assertReady(db);
  return Response.json({ ok: true });
});
