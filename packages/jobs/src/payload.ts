import { z } from "zod";

// Keep addresses and token links out of the Trigger dashboard and run history.
export const mailPayload = z.strictObject({ id: z.uuid() });
export const mailTaskId = "send-account-email";
