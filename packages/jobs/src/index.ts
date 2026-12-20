import { idempotencyKeys, tasks } from "@trigger.dev/sdk";
import type { sendAccountEmail } from "../trigger/account-email";
import { mailPayload, mailTaskId } from "./payload";

export async function dispatchMail(id: string) {
  const payload = mailPayload.parse({ id });
  const idempotencyKey = await idempotencyKeys.create([mailTaskId, id], { scope: "global" });
  await tasks.trigger<typeof sendAccountEmail>(mailTaskId, payload, {
    idempotencyKey,
    idempotencyKeyTTL: "1h",
  });
}
