import { createHmac } from "node:crypto";
import { betterAuth } from "better-auth";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { compare } from "bcryptjs";
import type { Pool, PoolClient } from "pg";
import { z } from "zod";
import type { Config } from "@workspace/config/server";
import { brand } from "@workspace/config/brand";
import { Problem, transaction } from "@workspace/database";

import { enqueue } from "@workspace/email";

export function identity(pool: Pool, settings: Config) {
  return betterAuth({
    database: pool,
    baseURL: settings.origin,
    appName: brand.name,
    secret: settings.secret,
    trustedOrigins: [settings.origin],
    telemetry: { enabled: false },
    logger: { disabled: true },
    user: {
      modelName: "users",
      fields: { emailVerified: "email_verified", createdAt: "created_at", updatedAt: "updated_at" },
    },
    advanced: {
      useSecureCookies: !settings.local,
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
      ipAddress: { disableIpTracking: true },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      disableSessionRefresh: true,
      cookieCache: { enabled: false },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      password: {
        hash: hashPassword,
        verify: ({ hash, password }) =>
          hash.startsWith("$2") ? compare(password, hash) : verifyPassword({ hash, password }),
      },
      sendResetPassword: ({ user, token }) => enqueue(pool, settings, user.email, "reset", token),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: settings.mail !== "disabled",
      autoSignInAfterVerification: false,
      sendVerificationEmail: ({ user, token }) =>
        enqueue(pool, settings, user.email, "verify", token),
    },
  });
}
export type Auth = ReturnType<typeof identity>;
export const email = z.email().max(255).toLowerCase();
export const password = z.string().min(12, "Use at least 12 characters.").max(128);
export const name = z.string().trim().min(1, "Enter your name.").max(255);
export const preferences = z.strictObject({
  name,
  theme: z.enum(["light", "dark", "system"]),
  timezone: z
    .string()
    .max(100)
    .refine(
      (t) => !t || t === "UTC" || Intl.supportedValuesOf("timeZone").includes(t),
      "Choose a valid time zone.",
    ),
});
export async function save(pool: Pool, user: string, data: unknown) {
  const profile = preferences.parse(data);
  await transaction(pool, async (db) => {
    await db.query("UPDATE users SET name=$2,updated_at=now() WHERE id=$1", [user, profile.name]);
    await db.query(
      `INSERT INTO user_preferences(user_id,theme,timezone) VALUES($1,$2,$3)
 ON CONFLICT(user_id) DO UPDATE SET theme=excluded.theme,timezone=excluded.timezone,updated_at=now()`,
      [user, profile.theme, profile.timezone],
    );
  });
}
export async function erase(
  pool: Pool,
  guardDeletion: (db: PoolClient, user: string) => Promise<void>,
  user: string,
) {
  await transaction(pool, async (db) => {
    const row = await db.query("SELECT email FROM users WHERE id=$1 FOR UPDATE", [user]);
    if (!row.rowCount) throw new Problem(401, "Sign in again.");
    await guardDeletion(db, user);
    await db.query("DELETE FROM mail WHERE recipient=$1", [row.rows[0].email]);
    await db.query("DELETE FROM verification WHERE value=$1", [user]);
    await db.query("DELETE FROM users WHERE id=$1", [user]);
  });
}
export async function limit(pool: Pool, settings: Config, key: string, maximum: number) {
  const bucket = createHmac("sha256", settings.secret).update(key).digest("hex");
  const result = await pool.query(
    `INSERT INTO requests VALUES($1,1,now()+interval '5 minutes')
 ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN requests.until_at<=now() THEN 1 ELSE requests.hits+1 END,
 until_at=CASE WHEN requests.until_at<=now() THEN excluded.until_at ELSE requests.until_at END RETURNING hits`,
    [bucket],
  );
  if (result.rows[0].hits > maximum)
    throw new Problem(429, "Too many requests. Try again in five minutes.");
}
