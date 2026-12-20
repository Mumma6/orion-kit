import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import type { Pool } from "pg";
import type { Config } from "@workspace/config/server";
import { Problem } from "@workspace/database";
import { Account, screens } from "./sign-in.js";
import { documentPage, Logo, Theme } from "@workspace/ui/layout";
import { type Auth, email, password, name, limit } from "@workspace/auth";
import { message } from "@workspace/email";

export const headers = (request: FastifyRequest) =>
  new Headers({ cookie: request.headers.cookie ?? "" });
const notices = {
  expired: "Your session ended. Sign in again.",
  verified: "Email verified. You can now sign in.",
  reset: "Password updated. Sign in again.",
  deleted: "Account deleted.",
};
const token = z.string().min(1).max(4096);
export function accounts(app: FastifyInstance, pool: Pool, auth: Auth, settings: Config) {
  for (const screen of ["login", "signup", "sent", "verify", "forgot", "reset"] as const) {
    app.get(`/${screen}`, async (req, res) => {
      const query = z
        .object({ token: z.string().optional(), notice: z.string().optional() })
        .parse(req.query);
      const notice = z.enum(["expired", "verified", "reset", "deleted"]).safeParse(query.notice);
      return res
        .type("text/html")
        .send(
          documentPage(
            screens[screen],
            <Account
              screen={screen}
              token={query.token ?? ""}
              notice={notice.success ? notices[notice.data] : ""}
              disabled={settings.mail === "disabled"}
              capture={settings.mail === "capture"}
            />,
          ),
        );
    });
  }
  if (settings.mail === "capture")
    app.get("/mail", async (_, res) => {
      const rows = await pool.query(
        "SELECT id,recipient,subject,link FROM mail WHERE capture AND created_at>now()-interval '1 hour' ORDER BY created_at DESC LIMIT 20",
      );
      return res.type("text/html").send(
        documentPage(
          "Local inbox",
          <>
            <div className="top wrap">
              <Logo />
              <Theme />
            </div>
            <main id="main" className="wrap inbox">
              <h1>Local inbox</h1>
              <p>Development only · Messages expire after one hour.</p>
              {rows.rows.map((row) => (
                <section className="box" key={row.id}>
                  <p>{row.recipient}</p>
                  {message(row.subject, row.link)}
                </section>
              ))}
            </main>
          </>,
        ),
      );
    });
  const allowMail = () => {
    if (settings.mail === "disabled") throw new Problem(503, "Mail delivery is disabled.");
  };
  const throttle = async (req: FastifyRequest, address: string) => {
    await limit(pool, settings, `auth-${req.ip}`, 60);
    await limit(pool, settings, address, 12);
  };
  app.post("/signup", async (req) => {
    allowMail();
    const body = z.strictObject({ email, password, name }).parse(req.body);
    await throttle(req, body.email);
    const result = await auth.api.signUpEmail({ body, asResponse: true });
    if (!result.ok) throw new Problem(400, "Check your details or try signing in.");
    return { to: "/sent" };
  });
  app.post("/login", async (req, res) => {
    const body = z.strictObject({ email, password: z.string().min(1).max(255) }).parse(req.body);
    await throttle(req, body.email);
    const result = await auth.api.signInEmail({ body, asResponse: true });
    if (result.status === 403) {
      allowMail();
      return { to: "/sent" };
    }
    if (!result.ok) throw new Problem(401, "Check your email and password.");
    res.header("Set-Cookie", result.headers.getSetCookie());
    return { to: "/dashboard" };
  });
  app.post("/verify", async (req) => {
    const query = z.strictObject({ token }).parse(req.body);
    const result = await auth.api.verifyEmail({ query, asResponse: true });
    if (!result.ok) throw new Problem(400, "This link has expired. Sign in to request another.");
    return { to: "/login?notice=verified" };
  });
  app.post("/forgot", async (req) => {
    allowMail();
    const body = z.strictObject({ email }).parse(req.body);
    await throttle(req, body.email);
    await auth.api.requestPasswordReset({ body });
    return { to: "/sent" };
  });
  app.post("/reset", async (req) => {
    const data = z.strictObject({ token, password }).parse(req.body);
    const result = await auth.api.resetPassword({
      body: { token: data.token, newPassword: data.password },
      asResponse: true,
    });
    if (!result.ok) throw new Problem(400, "This link has expired. Request a new reset email.");
    return { to: "/login?notice=reset" };
  });
  app.post("/logout", async (req, res) => {
    const response = await auth.api.signOut({ headers: headers(req), asResponse: true });
    if (!response.ok) throw new Problem(503, "Sign out failed. Try again.");
    res.header("Set-Cookie", response.headers.getSetCookie());
    return { to: "/login" };
  });
}
