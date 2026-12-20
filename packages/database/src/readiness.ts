import { eq } from "drizzle-orm";
import type { Database } from "./client";
import { users, account, session, tasks, preferences, billing } from "./schema";

// Ask PostgreSQL to resolve required columns without reading account data.
export async function assertReady(db: Pick<Database, "select">) {
  await db
    .select({
      user: users.id,
      credential: account.id,
      session: session.id,
      revision: tasks.revision,
      timezone: preferences.timezone,
      verified: billing.customerVerified,
    })
    .from(users)
    .leftJoin(account, eq(account.userId, users.id))
    .leftJoin(session, eq(session.userId, users.id))
    .leftJoin(tasks, eq(tasks.userId, users.id))
    .leftJoin(preferences, eq(preferences.userId, users.id))
    .leftJoin(billing, eq(billing.userId, users.id))
    .limit(0);
}
