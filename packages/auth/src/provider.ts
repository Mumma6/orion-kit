import { brand } from "@workspace/config/brand";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { compare } from "bcryptjs";
import type { Database } from "@workspace/database";
import { account, session, users, verification } from "@workspace/database/schema";
import { enqueue, subjects, type MailOptions } from "@workspace/email";

export interface IdentityOptions {
  origin: string;
  local: boolean;
  secret: string;
  mail: MailOptions;
}

async function dispatch(id: string) {
  const { dispatchMail } = await import("@workspace/jobs");
  await dispatchMail(id);
}

export function authentication(db: Database, options: IdentityOptions, reportFailure?: () => void) {
  async function send(email: string, action: "verify" | "reset", token: string) {
    const link = new URL("/" + action, options.origin);
    link.searchParams.set("token", token);
    try {
      await enqueue(db, options.mail, email, link.href, subjects[action], dispatch);
    } catch {
      // Better Auth can complete signup before its after-commit email hook runs.
      if (!reportFailure) throw Error("Account email delivery failed.");
      reportFailure();
    }
  }
  return betterAuth({
    appName: brand.name,
    baseURL: options.origin,
    trustedOrigins: [options.origin],
    secret: options.secret,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user: users, account, session, verification },
      transaction: true,
    }),
    verification: { storeIdentifier: "hashed" },
    telemetry: { enabled: false },
    logger: { disabled: true },
    advanced: {
      useSecureCookies: !options.local,
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
      ipAddress: { disableIpTracking: true },
    },
    session: {
      expiresIn: 7 * 24 * 60 * 60,
      disableSessionRefresh: true,
      cookieCache: { enabled: false },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 12,
      maxPasswordLength: 255, // Legacy logins. Signup and reset are capped at 128 by the public contracts.
      resetPasswordTokenExpiresIn: 3600,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, token }) => send(user.email, "reset", token),
      password: {
        hash: hashPassword,
        verify: ({ hash, password }) =>
          hash.startsWith("$2") ? compare(password, hash) : verifyPassword({ hash, password }),
      },
    },
    emailVerification: {
      expiresIn: 3600,
      sendOnSignUp: true,
      sendOnSignIn: options.mail.mode !== "disabled",
      autoSignInAfterVerification: false,
      sendVerificationEmail: ({ user, token }) => send(user.email, "verify", token),
    },
  });
}
