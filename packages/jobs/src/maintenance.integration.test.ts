import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { it, expect } from "vitest";
import { localUrl, withDatabase } from "@workspace/database";
import { mail } from "@workspace/database/schema";
import { maintenance } from "./maintenance";

it("recovers orphaned dispatches while leaving provider retries and captured mail alone", async () => {
  await withDatabase(localUrl(process.env.TEST_DATABASE_URL, "test"), async (db) => {
    const recipient = randomUUID() + "@example.org";
    const letter = (ageMinutes: number, attempts = 0, capture = false) => ({
      id: randomUUID(),
      recipient,
      subject: "Reset your password",
      link: "https://app.example.org/reset?token=" + randomUUID(),
      createdAt: new Date(Date.now() - ageMinutes * 60_000),
      attempts,
      capture,
    });
    const orphan = letter(5);
    const expired = letter(65);
    const fixtures = [orphan, expired, letter(0), letter(5, 1), letter(5, 0, true)];
    // Roll back the global cleanup as well as our fixtures on a shared test database.
    const rollback = Error("End isolated test");
    const run = db.transaction(async (tx) => {
      await tx.insert(mail).values(fixtures);
      const pending = await maintenance(tx);
      const ours = pending.filter((row) => fixtures.some((item) => item.id === row.id));
      expect(ours).toEqual([{ id: orphan.id }]);
      const retained = await tx
        .select({ id: mail.id })
        .from(mail)
        .where(eq(mail.recipient, recipient));
      expect(retained).toHaveLength(4);
      expect(retained.some((row) => row.id === expired.id)).toBe(false);
      throw rollback;
    });
    await expect(run).rejects.toBe(rollback);
  });
});
