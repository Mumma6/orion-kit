import { randomBytes, randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { expect, it, vi } from "vitest";
import { localUrl, withDatabase } from "@workspace/database";
import { account as credentialsTable, mail, users, verification } from "@workspace/database/schema";
import { problem } from "@workspace/contracts/errors";
import { inbox } from "@workspace/email";
import { identity } from "./index";

const origin = "http://127.0.0.1:3001";
const options = {
  origin,
  local: true,
  secret: randomBytes(32).toString("hex"),
  mail: { mode: "capture" },
} as const;

function cookie(response: Response) {
  const value = response.headers.getSetCookie().find((item) => item.includes("session_token="));
  if (!value) throw Error("Expected an authentication cookie.");
  expect(value.includes("HttpOnly")).toBe(true);
  expect(/SameSite=Lax/i.test(value)).toBe(true);
  expect(/Domain=/i.test(value)).toBe(false);
  return value;
}

it("issues a host-only session only after confirmation and revokes it on logout", async () => {
  await withDatabase(localUrl(process.env.TEST_DATABASE_URL, "test"), async (db) => {
    const account = {
      email: randomUUID() + "@example.org",
      password: randomBytes(20).toString("hex"),
      name: "Orion",
    };
    const auth = identity(db, options);
    const headers = new Headers({ origin });
    try {
      const created = await auth.signUp(account, headers);
      expect(await created.json()).toEqual({ ok: true });
      expect(created.headers.has("set-cookie")).toBe(false);
      const credentials = { email: account.email, password: account.password };
      await expect(auth.signIn(credentials, headers)).rejects.toMatchObject({ status: 403 });
      const letter = (await inbox(db)).find((message) => message.recipient === account.email);
      if (!letter) throw Error("Expected a local verification email.");
      const link = new URL(letter.link);
      expect(link.origin).toBe(origin);
      expect(link.pathname).toBe("/verify");
      const token = link.searchParams.get("token");
      if (!token) throw Error("Missing verification token.");
      await auth.verify({ token }, headers);
      const signedIn = await auth.signIn(credentials, headers);
      expect(await signedIn.json()).toEqual({ ok: true });
      const sessionCookie = cookie(signedIn);
      headers.set("cookie", sessionCookie.split(";")[0] ?? "");
      const actor = await auth.session(headers);
      expect(actor?.id).toBeTruthy();
      expect(actor).toEqual({
        id: actor?.id,
        name: account.name,
        email: account.email,
      });
      await auth.signOut(headers);
      expect(await auth.session(headers)).toBeNull();
    } finally {
      await db.delete(mail).where(eq(mail.recipient, account.email));
      await db.delete(users).where(eq(users.email, account.email));
    }
  });
});

it("verifies a migrated account with a long bcrypt credential, then consumes the reset once and revokes existing sessions", async () => {
  await withDatabase(localUrl(process.env.TEST_DATABASE_URL, "test"), async (db) => {
    const id = randomUUID();
    const email = id + "@example.org";
    const password = randomBytes(80).toString("hex");
    const headers = new Headers({ origin });
    const auth = identity(db, options);
    try {
      await db.insert(users).values({ id, email, emailVerified: false, name: "Migrated" });
      await db.insert(credentialsTable).values({
        id: randomUUID(),
        accountId: id,
        userId: id,
        providerId: "credential",
        password: await hash(password, 10),
      });
      await expect(auth.signIn({ email, password }, headers)).rejects.toMatchObject({
        status: 403,
      });
      const confirmation = (await inbox(db)).find((message) => message.recipient === email);
      const proof = confirmation && new URL(confirmation.link).searchParams.get("token");
      if (!proof) throw Error("Expected verification for the migrated account.");
      await auth.verify({ token: proof }, headers);
      const signedIn = await auth.signIn({ email, password }, headers);
      const oldSession = new Headers({ origin, cookie: cookie(signedIn).split(";")[0] ?? "" });
      expect((await auth.session(oldSession))?.id).toBe(id);
      const anonymous = await auth.forgot({ email: randomUUID() + "@example.org" }, headers);
      const recovery = await auth.forgot({ email }, headers);
      expect(await anonymous.json()).toEqual(await recovery.json());
      const letter = (await inbox(db)).find((message) => message.recipient === email);
      if (!letter) throw Error("Expected a reset email.");
      const link = new URL(letter.link);
      expect(link.origin).toBe(origin);
      expect(link.pathname).toBe("/reset");
      const token = link.searchParams.get("token");
      if (!token) throw Error("Missing token.");
      const [record] = await db
        .select({ identifier: verification.identifier })
        .from(verification)
        .where(eq(verification.value, id));
      expect(record?.identifier.includes(token)).toBe(false);
      const reset = { token, password: randomBytes(20).toString("hex") };
      await auth.reset(reset, headers);
      expect(await auth.session(oldSession)).toBeNull();
      await expect(auth.reset(reset, headers)).rejects.toMatchObject({ status: 400 });
      await expect(auth.signIn({ email, password }, headers)).rejects.toMatchObject({
        status: 401,
      });
      const [updated] = await db
        .select({ hash: credentialsTable.password })
        .from(credentialsTable)
        .where(eq(credentialsTable.userId, id));
      expect(updated?.hash?.startsWith("$2")).toBe(false);
      const hosted = {
        ...options,
        origin: "https://app.example.org",
        local: false,
        mail: { mode: "disabled" },
      } as const;
      const verified = identity(db, hosted);
      const secure = await verified.signIn(
        { email, password: reset.password },
        new Headers({ origin: hosted.origin }),
      );
      expect(/; Secure/i.test(cookie(secure))).toBe(true);
    } finally {
      await db.delete(verification).where(eq(verification.value, id));
      await db.delete(mail).where(eq(mail.recipient, email));
      await db.delete(users).where(eq(users.id, id));
    }
  });
});

it("checks the password and billing guard before deleting the account and all sessions", async () => {
  await withDatabase(localUrl(process.env.TEST_DATABASE_URL, "test"), async (db) => {
    const auth = identity(db, options);
    const headers = new Headers({ origin });
    const email = randomUUID() + "@example.org";
    const password = randomBytes(20).toString("hex");
    try {
      await auth.signUp({ email, password, name: "Deleting" }, headers);
      const message = (await inbox(db)).find((item) => item.recipient === email);
      const token = message && new URL(message.link).searchParams.get("token");
      if (!token) throw Error("Expected a verification token");
      await auth.verify({ token }, headers);
      const session = await auth.signIn({ email, password }, headers);
      headers.set("cookie", cookie(session).split(";")[0] ?? "");
      const allowed = () => Promise.resolve();
      const blocked = () => Promise.reject(problem(409, "Pending subscription."));
      await expect(
        auth.deleteAccount({ password: "wrong" }, headers, allowed),
      ).rejects.toMatchObject({ status: 403 });
      await expect(auth.deleteAccount({ password }, headers, blocked)).rejects.toMatchObject({
        status: 409,
      });
      expect((await auth.session(headers))?.email).toBe(email);
      const deleted = await auth.deleteAccount({ password }, headers, allowed);
      expect(deleted.headers.has("set-cookie")).toBe(true);
      expect(await auth.session(headers)).toBeNull();
      expect((await inbox(db)).some((item) => item.recipient === email)).toBe(false);
      expect(
        await db.select({ id: users.id }).from(users).where(eq(users.email, email)),
      ).toHaveLength(0);
    } finally {
      await db.delete(mail).where(eq(mail.recipient, email));
      await db.delete(users).where(eq(users.email, email));
    }
  });
});

it("forbids hosted capture and blocks signup when mail is disabled", async () => {
  await withDatabase(localUrl(process.env.TEST_DATABASE_URL, "test"), async (db) => {
    expect(() => identity(db, { ...options, local: false })).toThrow(
      "Local mail capture is disabled.",
    );
    const email = randomUUID() + "@example.org";
    const blocked = identity(db, { ...options, mail: { mode: "disabled" } });
    await expect(
      blocked.signUp({ name: "Blocked", email, password: randomUUID() }, new Headers({ origin })),
    ).rejects.toMatchObject({ status: 503 });
    expect(
      await db.select({ id: users.id }).from(users).where(eq(users.email, email)),
    ).toHaveLength(0);
  });
});

it("reports a provider outage privately while keeping the password recovery response generic", async () => {
  await withDatabase(localUrl(process.env.TEST_DATABASE_URL, "test"), async (db) => {
    const id = randomUUID();
    const email = id + "@example.org";
    const diagnostic = vi.fn();
    const auth = identity(
      db,
      {
        ...options,
        mail: {
          mode: "resend",
          key: "re_synthetic",
          from: "sender@example.org",
          background: false,
        },
      },
      diagnostic,
    );
    const headers = new Headers({ origin });
    const rejected = vi.fn(() =>
      Promise.resolve(
        Response.json({ name: "application_error", message: "unavailable" }, { status: 503 }),
      ),
    );
    vi.stubGlobal("fetch", rejected);
    try {
      await db.insert(users).values({ id, email, emailVerified: true, name: "Recover" });
      const absent = await auth.forgot({ email: randomUUID() + "@example.org" }, headers);
      const failed = await auth.forgot({ email }, headers);
      expect(rejected).toHaveBeenCalledOnce();
      expect(diagnostic.mock.calls).toEqual([["RECOVERY_MAIL_FAILED"]]);
      expect(failed.status).toBe(absent.status);
      expect(failed.headers.has("set-cookie")).toBe(false);
      expect(await failed.json()).toEqual(await absent.json());
    } finally {
      vi.unstubAllGlobals();
      await db.delete(verification).where(eq(verification.value, id));
      await db.delete(users).where(eq(users.id, id));
    }
  });
});

it("keeps signup generic during mail outages and resends verification on sign-in", async () => {
  await withDatabase(localUrl(process.env.TEST_DATABASE_URL, "test"), async (db) => {
    const email = randomUUID() + "@example.org";
    const data = { email, password: randomUUID(), name: "Confirm" };
    const report = vi.fn();
    const headers = new Headers({ origin });
    const offline = identity(
      db,
      {
        ...options,
        mail: {
          mode: "resend",
          key: "re_synthetic",
          from: "sender@example.org",
          background: false,
        },
      },
      report,
    );
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        Response.json({ name: "application_error", message: "unavailable" }, { status: 503 }),
      ),
    );
    try {
      const signup = await offline.signUp(data, headers);
      const duplicate = await offline.signUp(data, headers);
      expect(signup.status).toBe(200);
      expect(duplicate.status).toBe(signup.status);
      expect(await signup.json()).toEqual(await duplicate.json());
      expect(report).toHaveBeenCalledExactlyOnceWith("VERIFICATION_MAIL_FAILED");
      const restored = identity(db, options);
      await expect(
        restored.signIn({ email, password: data.password }, headers),
      ).rejects.toMatchObject({ status: 403 });
      expect((await inbox(db)).some((item) => item.recipient === email)).toBe(true);
    } finally {
      vi.unstubAllGlobals();
      await db.delete(mail).where(eq(mail.recipient, email));
      await db.delete(users).where(eq(users.email, email));
    }
  });
});
