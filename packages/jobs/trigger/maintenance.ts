import { schedules } from "@trigger.dev/sdk";
import { workerConfig } from "@workspace/config/server";
import { withDatabase } from "@workspace/database";
import { dispatchMail } from "../src/index";
import { maintenance } from "../src/maintenance";

export const maintainAccounts = schedules.task({
  id: "maintain-accounts",
  cron: { pattern: "*/5 * * * *", environments: ["PRODUCTION", "STAGING"] },
  retry: { maxAttempts: 3, minTimeoutInMs: 2000, factor: 2 },
  run: async () => {
    const { database } = workerConfig();
    const pending = await withDatabase(database, maintenance);
    await Promise.all(pending.map(({ id }) => dispatchMail(id)));
    return { pending: pending.length };
  },
});
