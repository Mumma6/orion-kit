import { eq } from "drizzle-orm";
import { type Database } from "@workspace/database";
import { preferences, users } from "@workspace/database/schema";
import { profileInput, viewer, type Viewer, type ProfileInput } from "@workspace/contracts/account";

type Actor = Pick<Viewer, "id" | "email" | "name">;
export async function profile(db: Database, actor: Actor) {
  const [row] = await db
    .select({
      theme: preferences.theme,
      timezone: preferences.timezone,
      defaultStatus: preferences.defaultTaskStatus,
    })
    .from(preferences)
    .where(eq(preferences.userId, actor.id));
  return viewer.parse({
    ...actor,
    name: profileInput.shape.name.catch("Member").parse(actor.name),
    theme: profileInput.shape.theme.catch("system").parse(row?.theme),
    timezone: profileInput.shape.timezone.catch("UTC").parse(row?.timezone),
    defaultStatus: profileInput.shape.defaultStatus.catch("todo").parse(row?.defaultStatus),
  });
}
export async function saveProfile(db: Database, actor: Actor, input: ProfileInput) {
  const updatedAt = new Date();
  const data = {
    theme: input.theme,
    timezone: input.timezone,
    defaultTaskStatus: input.defaultStatus,
    updatedAt,
  };
  return db.transaction(async (tx) => {
    await tx.update(users).set({ name: input.name, updatedAt }).where(eq(users.id, actor.id));
    await tx
      .insert(preferences)
      .values({ userId: actor.id, ...data })
      .onConflictDoUpdate({ target: preferences.userId, set: data });
    return profile(tx, { ...actor, name: input.name });
  });
}
