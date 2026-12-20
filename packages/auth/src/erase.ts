import { eq, and, gt } from "drizzle-orm";
import { users, mail, session, verification } from "@workspace/database/schema";
import type { Database, Transaction } from "@workspace/database";
import { problem } from "@workspace/contracts/errors";

export type DeletionGuard = (tx: Transaction, user: string) => Promise<void>;

export async function erase(db: Database, userId: string, sessionId: string, guard: DeletionGuard) {
  await db.transaction(async (tx) => {
    const [actor] = await tx
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    if (!actor) throw problem(401, "Sign in again.");
    const [valid] = await tx
      .select({ id: session.id })
      .from(session)
      .where(
        and(
          eq(session.id, sessionId),
          eq(session.userId, userId),
          gt(session.expiresAt, new Date()),
        ),
      )
      .for("update");
    if (!valid) throw problem(401, "Sign in again.");
    await guard(tx, userId);
    await tx.delete(mail).where(eq(mail.recipient, actor.email));
    await tx.delete(verification).where(eq(verification.value, userId));
    await tx.delete(users).where(eq(users.id, userId));
  });
}
