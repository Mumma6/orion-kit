import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import type { Database } from "@workspace/database";
import { mail } from "@workspace/database/schema";
import { resend, type MailTransport } from "./transport";

export { resend, type MailTransport };
export { subjects } from "./layout";
export type MailOptions =
  | { mode: "capture" }
  | { mode: "disabled" }
  | { mode: "resend"; key: string; from: string; background: boolean };

export function inbox(db: Database) {
  return db
    .select({ recipient: mail.recipient, subject: mail.subject, link: mail.link })
    .from(mail)
    .where(and(eq(mail.capture, true), gt(mail.createdAt, sql`now() - interval '1 hour'`)))
    .orderBy(desc(mail.createdAt))
    .limit(30);
}

export async function deliver(db: Database, id: string, send: MailTransport) {
  const [letter] = await db
    .update(mail)
    .set({ attempts: sql`${mail.attempts}+1` })
    .where(
      and(
        eq(mail.id, id),
        eq(mail.capture, false),
        gt(mail.createdAt, sql`now() - interval '1 hour'`),
      ),
    )
    .returning({ id: mail.id, recipient: mail.recipient, subject: mail.subject, link: mail.link });
  if (!letter) return "skipped";
  // Resend uses the same ID even if the worker crashes between acceptance and deletion.
  await send(letter);
  await db.delete(mail).where(eq(mail.id, id));
  return "sent";
}

export async function enqueue(
  db: Database,
  options: MailOptions,
  recipient: string,
  link: string,
  subject: string,
  dispatch: (id: string) => Promise<void>,
) {
  if (options.mode === "disabled") throw Error("Mail delivery is disabled.");
  if (options.mode === "resend" && !options.background) {
    return resend(options.key, options.from)({ recipient, link, subject, id: randomUUID() });
  }
  const [letter] = await db
    .insert(mail)
    .values({ recipient, subject, link, capture: options.mode === "capture" })
    .onConflictDoNothing()
    .returning({ id: mail.id });
  if (!letter || options.mode === "capture") return;
  await dispatch(letter.id);
}
