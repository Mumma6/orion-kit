import { billing } from "@workspace/payment";
import { readText } from "../../../http/body";
import { route } from "../../../http/route";
export const POST = route(
  async ({ settings, db, request }) => {
    const payload = await readText(request, 1_048_576);
    await billing(db, settings.stripe).receive(
      payload,
      request.headers.get("stripe-signature") ?? "",
    );
    return Response.json({ received: true });
  },
  { webhook: true },
);
