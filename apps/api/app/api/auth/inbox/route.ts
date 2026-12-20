import { problem } from "@workspace/contracts/errors";
import { inbox } from "@workspace/email";
import { route } from "../../../../http/route";
export const GET = route(async ({ db, settings }) => {
  if (!settings.local || settings.mail.mode !== "capture") throw problem(404, "Not found.");
  return Response.json(await inbox(db));
});
