import { deliveryStatus } from "@workspace/config/server";
import { emailDelivery } from "@workspace/contracts/account";
import { requestHandler } from "../../../../http/route";

export const GET = requestHandler(({ settings }) => {
  const delivery = deliveryStatus(settings.mail);
  return Response.json(emailDelivery.parse({ delivery }));
});
