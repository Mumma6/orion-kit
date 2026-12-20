import { throttle } from "../../../../features/account/throttle";
import { billing } from "@workspace/payment";
import { checkoutInput } from "@workspace/contracts/billing";
import { body } from "../../../../http/body";
import { authenticated } from "../../../../http/route";
export const POST = authenticated(async ({ actor, settings, db, request }) => {
  const { plan } = await body(request, checkoutInput);
  await throttle(db, "checkout", actor.id, settings.secret);
  const url = await billing(db, settings.stripe).checkout(actor.id, settings.origin, plan);
  return Response.json({ url });
});
