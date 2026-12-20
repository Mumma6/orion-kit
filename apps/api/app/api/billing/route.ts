import { billing } from "@workspace/payment";
import { billingSummary } from "@workspace/contracts/billing";
import { authenticated } from "../../../http/route";
export const GET = authenticated(async ({ actor, settings, db }) => {
  const summary = await billing(db, settings.stripe).summary(actor.id);
  return Response.json(billingSummary.parse(summary));
});
