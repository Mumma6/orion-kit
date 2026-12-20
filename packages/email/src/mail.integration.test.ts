import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { it, expect, vi } from "vitest";
import { localUrl, withDatabase } from "@workspace/database";
import { mail } from "@workspace/database/schema";
import { deliver, enqueue, inbox, type MailTransport } from "./index";

it("a failed attempt is retryable with the original ID and cannot consume captured email", async () => {
  const url = localUrl(process.env.TEST_DATABASE_URL, "test");
  const recipient = randomUUID() + "@example.org";
  const destination = "https://app.example.org/verify?token=" + randomUUID();
  const dispatched: string[] = [];
  const dispatch = (id: string) => {
    dispatched.push(id);
    return Promise.resolve();
  };
  const mode = {
    mode: "resend",
    key: "synthetic",
    from: "noreply@example.org",
    background: true,
  } as const;
  await withDatabase(url, async (db) => {
    try {
      await enqueue(db, mode, recipient, destination, "Verify your email", dispatch);
      await enqueue(db, mode, recipient, destination, "Verify your email", dispatch);
      expect(dispatched).toHaveLength(1);
      const [id] = dispatched;
      if (!id) throw Error("Missing delivery record.");
      expect((await inbox(db)).some((item) => item.recipient === recipient)).toBe(false);
      const send = vi
        .fn<MailTransport>()
        .mockRejectedValueOnce(Error("offline"))
        .mockResolvedValue(undefined);
      await expect(deliver(db, id, send)).rejects.toThrow("offline");
      expect(await deliver(db, id, send)).toBe("sent");
      expect(await deliver(db, id, send)).toBe("skipped");
      expect(send.mock.calls.map(([letter]) => letter.id)).toEqual([id, id]);
      await enqueue(db, { mode: "capture" }, recipient, destination, "Verify your email", dispatch);
      const [capture] = await db
        .select({ id: mail.id })
        .from(mail)
        .where(eq(mail.recipient, recipient));
      if (!capture) throw Error("No captured message.");
      expect(await deliver(db, capture.id, send)).toBe("skipped");
      expect(send).toHaveBeenCalledTimes(2);
      expect((await inbox(db)).some((item) => item.recipient === recipient)).toBe(true);
    } finally {
      await db.delete(mail).where(eq(mail.recipient, recipient));
    }
  });
});
