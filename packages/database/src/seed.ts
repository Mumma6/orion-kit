import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { loadLocal } from "@workspace/config/local";
import { localUrl, withDatabase } from "./client";
import { tasks, users } from "./schema";

loadLocal("../..");

const url = localUrl(process.env.DATABASE_URL, "local");
const fixtureId = "orion-local-fixture";
const requested = process.env.SEED_EMAIL?.trim().toLowerCase();
const email = z.email().parse(requested || "demo@orion.example");

await withDatabase(url, (db) =>
  db.transaction(async (tx) => {
    // A local fixture has no credential. Never attach credentials or verification to an existing account.
    if (!requested)
      await tx
        .insert(users)
        .values({
          id: fixtureId,
          email,
          name: "Orion Demo",
          emailVerified: true,
        })
        .onConflictDoNothing();
    const [owner] = await tx
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.email, email),
          eq(users.emailVerified, true),
          requested ? undefined : eq(users.id, fixtureId),
        ),
      )
      .for("update");
    if (!owner) throw Error("Set SEED_EMAIL to a verified local account.");
    if (await tx.$count(tasks, eq(tasks.userId, owner.id))) return;
    await tx.insert(tasks).values([
      { userId: owner.id, title: "Customize the workspace", status: "todo" },
      { userId: owner.id, title: "Read the architecture guide", status: "in-progress" },
      {
        userId: owner.id,
        title: "Connect PostgreSQL",
        status: "completed",
        completedAt: new Date(),
      },
    ]);
  }),
);
console.log("Local seed complete.");
