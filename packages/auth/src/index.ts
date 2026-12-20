import { setTimeout as delay } from "node:timers/promises";
import { problem } from "@workspace/contracts/errors";
import type { Database } from "@workspace/database";
import { authentication, type IdentityOptions } from "./provider";
import { erase, type DeletionGuard } from "./erase";

type Credentials = { email: string; password: string };

// Keep the provider's raw tokens and account fields out of public JSON.
function outcome(response: Response, failure: string) {
  if (response.status >= 500) throw problem(503, "Account service unavailable.");
  if (response.status === 429) throw problem(429, "Too many requests. Try again later.");
  if (!response.ok)
    throw problem(response.status === 401 ? 401 : response.status === 403 ? 403 : 400, failure);
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const cookie of response.headers.getSetCookie()) headers.append("Set-Cookie", cookie);
  return Response.json({ ok: true }, { headers });
}

export function identity(
  db: Database,
  options: IdentityOptions,
  report?: (code: "RECOVERY_MAIL_FAILED" | "VERIFICATION_MAIL_FAILED") => void,
) {
  if (!options.local && options.mail.mode === "capture")
    throw problem(503, "Local mail capture is disabled.");
  function service() {
    return authentication(db, options).api;
  }

  async function action(
    run: (api: ReturnType<typeof service>) => Promise<Response>,
    failure: string,
    mail: "signup" | "recovery" | "optional" = "optional",
  ) {
    if (mail !== "optional" && options.mail.mode === "disabled")
      throw problem(503, "Mail delivery is disabled.");
    let deliveryFailed = false;
    const { api } = authentication(db, options, () => {
      deliveryFailed = true;
    });
    const response = await run(api);
    if (deliveryFailed) {
      // A provider outage must not disclose whether an address has an account.
      if (mail === "recovery") report?.("RECOVERY_MAIL_FAILED");
      else if (mail === "signup") report?.("VERIFICATION_MAIL_FAILED");
      else throw problem(503, "Email delivery unavailable. Try again later.");
    }
    return outcome(response, failure);
  }

  async function session(headers: Headers) {
    const current = await service().getSession({ headers });
    if (!current?.user.emailVerified) return null;
    const { id, name, email } = current.user;
    return { id, name, email };
  }

  return {
    session,
    signUp(body: Credentials & { name: string }, headers: Headers) {
      return action(
        (api) => api.signUpEmail({ headers, body, asResponse: true }),
        "Account creation failed.",
        "signup",
      );
    },
    signIn(body: Credentials, headers: Headers) {
      return action(
        (api) => api.signInEmail({ headers, body, asResponse: true }),
        "Check your email and password and verify your address.",
      );
    },
    verify(query: { token: string }, headers: Headers) {
      return action(
        (api) => api.verifyEmail({ headers, query, asResponse: true }),
        "This verification link is invalid or expired.",
      );
    },
    async forgot(body: { email: string }, headers: Headers) {
      // Reduce timing differences between a missing account and a typical provider response.
      const start = performance.now();
      const response = await action(
        (api) => api.requestPasswordReset({ headers, body, asResponse: true }),
        "Unable to start password recovery.",
        "recovery",
      );
      const remaining = 750 - (performance.now() - start);
      if (!options.local && remaining > 0) await delay(remaining);
      return response;
    },
    reset({ password, token }: { password: string; token: string }, headers: Headers) {
      return action(
        (api) =>
          api.resetPassword({ headers, body: { newPassword: password, token }, asResponse: true }),
        "This reset link is invalid or expired.",
      );
    },
    async deleteAccount(body: { password: string }, headers: Headers, guard: DeletionGuard) {
      const api = service();
      const current = await api.getSession({ headers });
      if (!current?.user.emailVerified) throw problem(401, "Sign in again.");
      const challenge = await api.verifyPassword({ body, headers, asResponse: true });
      if (!challenge.ok) throw problem(403, "Check your password.");
      await erase(db, current.user.id, current.session.id, guard);
      return outcome(await api.signOut({ headers, asResponse: true }), "Sign out failed.");
    },
    signOut(headers: Headers) {
      return action((api) => api.signOut({ headers, asResponse: true }), "Sign out failed.");
    },
  };
}

export type { IdentityOptions };
