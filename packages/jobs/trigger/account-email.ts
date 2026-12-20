import { logger, schemaTask } from "@trigger.dev/sdk";
import { workerConfig } from "@workspace/config/server";
import { withDatabase } from "@workspace/database";
import { deliver, resend } from "@workspace/email";
import { mailPayload, mailTaskId } from "../src/payload";

export const sendAccountEmail = schemaTask({
  id: mailTaskId,
  schema: mailPayload,
  retry: {
    maxAttempts: 5,
    factor: 2,
    minTimeoutInMs: 1000,
    maxTimeoutInMs: 30000,
    randomize: true,
  },
  onFailure: ({ payload }) => {
    logger.error("Account email delivery exhausted retries", { mailId: payload.id });
  },
  run: async ({ id }) => {
    const { database, mail } = workerConfig();
    const send = resend(mail.key, mail.from);
    return withDatabase(database, (db) => deliver(db, id, send));
  },
});
