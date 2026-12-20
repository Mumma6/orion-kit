import { throttle } from "../../../../features/account/throttle";
import { billing } from "@workspace/payment";
import { authenticated } from "../../../../http/route";
export const POST = authenticated(async ({ actor, settings, db }) => {
  await throttle(db, "portal", actor.id, settings.secret);
  const url = await billing(db, settings.stripe).portal(actor.id, settings.origin);
  return Response.json({ url });
});
