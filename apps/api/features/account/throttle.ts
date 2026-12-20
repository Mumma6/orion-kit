import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Database } from "@workspace/database";
import { requests } from "@workspace/database/schema";
import { problem } from "@workspace/contracts/errors";
export async function throttle(db: Database, operation: string, key: string, secret: string) {
  const bucket = createHmac("sha256", secret)
    .update(operation + "|" + key)
    .digest("hex");
  const untilAt = new Date(Date.now() + 300_000);
  const expired = sql`${requests.untilAt} <= now()`;
  const [row] = await db
    .insert(requests)
    .values({ bucket, hits: 1, untilAt })
    .onConflictDoUpdate({
      target: requests.bucket,
      set: {
        hits: sql`case when ${expired} then 1 else ${requests.hits} + 1 end`,
        untilAt: sql`case when ${expired} then excluded.until_at else ${requests.untilAt} end`,
      },
    })
    .returning({ hits: requests.hits });
  if (!row || row.hits > 10) throw problem(429, "Too many attempts. Try again in five minutes.");
}
