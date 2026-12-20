import { and, eq, lt, sql, asc } from "drizzle-orm";
import type { Database } from "@workspace/database";
import { mail, requests, session, verification } from "@workspace/database/schema";

export async function maintenance(db: Database) {
  await db.delete(requests).where(lt(requests.untilAt, sql`now()`));
  await db.delete(session).where(lt(session.expiresAt, sql`now()`));
  await db.delete(verification).where(lt(verification.expiresAt, sql`now()`));
  await db.delete(mail).where(lt(mail.createdAt, sql`now() - interval '1 hour'`));
  // Catch dispatch failures after a successful insert. Trigger deduplicates any run already started.
  return db
    .select({ id: mail.id })
    .from(mail)
    .where(
      and(
        eq(mail.capture, false),
        eq(mail.attempts, 0),
        lt(mail.createdAt, sql`now() - interval '2 minutes'`),
      ),
    )
    .orderBy(asc(mail.createdAt))
    .limit(50);
}
