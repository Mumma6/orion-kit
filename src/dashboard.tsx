import { createHmac } from "node:crypto";
import type { Pool } from "pg";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import type { Config } from "./config.js";
import { Problem } from "./db.js";
import { membership, paid } from "./billing/plans.js";
import { checkout, portal, type Provider } from "./billing/stripe.js";
import { type Auth, save, erase, limit } from "./identity/auth.js";
import { headers } from "./identity/routes.js";
import { Billing, Settings } from "./ui/account.js";
import { Workspace, documentPage } from "./ui/layout.js";
import { featurePage, featureAction, featureSettings, navigation } from "./tasks/routes.js";

export function dashboard(
  app: FastifyInstance,
  pool: Pool,
  auth: Auth,
  settings: Config,
  service?: Provider,
) {
  const session = (req: FastifyRequest) => auth.api.getSession({ headers: headers(req) });
  const proof = (id: string) =>
    createHmac("sha256", settings.secret).update(id).digest("base64url");
  const paths = [
    ...navigation,
    { href: "/dashboard/billing", label: "Billing" },
    { href: "/dashboard/settings", label: "Settings" },
  ];
  for (const { href, label } of paths)
    app.get(href, async (req, res) => {
      const actor = await session(req);
      if (!actor) return res.redirect("/login?notice=expired");
      const { id: user, name, email } = actor.user;
      const pref = await pool.query(
        "SELECT theme,timezone FROM user_preferences WHERE user_id=$1",
        [user],
      );
      const viewer = {
        name,
        email,
        theme: pref.rows[0]?.theme ?? "system",
        timezone: pref.rows[0]?.timezone ?? "",
      };
      const plan = await membership(pool, user);
      const query = z
        .object({ returned: z.string().optional(), saved: z.string().optional() })
        .parse(req.query);
      const page =
        href === "/dashboard/billing" ? (
          <Billing plan={plan} enabled={!!service} returned={query.returned === "1"} />
        ) : href === "/dashboard/settings" ? (
          <Settings
            viewer={viewer}
            saved={query.saved === "1"}
            defaults={await featureSettings(pool, user)}
          />
        ) : (
          await featurePage(pool, user, viewer, href, req.query, plan)
        );
      return res.type("text/html").send(
        documentPage(
          label,
          <div data-workspace={proof(actor.session.id)}>
            <Workspace viewer={viewer} path={href} links={navigation}>
              {page}
            </Workspace>
          </div>,
          viewer.theme,
        ),
      );
    });
  app.post("/dashboard/*", async (req, res) => {
    const actor = await session(req);
    if (!actor || req.headers["x-workspace"] !== proof(actor.session.id))
      return res.status(401).send({ to: "/login?notice=expired" });
    const user = actor.user.id;
    const path = req.url.split("?")[0] ?? "";
    const body = req.body;
    if (path === "/dashboard/settings") {
      await save(pool, user, body);
      return { to: `${path}?saved=1` };
    }
    if (path === "/dashboard/delete") {
      await limit(pool, settings, `delete-${user}`, 5);
      const data = z.strictObject({ password: z.string().min(1).max(255) }).parse(body);
      const valid = await auth.api.verifyPassword({
        body: data,
        headers: headers(req),
        asResponse: true,
      });
      if (!valid.ok) throw new Problem(400, "Password does not match.");
      await erase(pool, service, user);
      const response = await auth.api.signOut({ headers: headers(req), asResponse: true });
      res.header("Set-Cookie", response.headers.getSetCookie());
      return { to: "/login?notice=deleted" };
    }
    if (path === "/dashboard/checkout" || path === "/dashboard/portal") {
      if (!service) throw new Problem(503, "Stripe is disabled.");
      await limit(pool, settings, `billing-${user}`, 15);
      if (path === "/dashboard/checkout") {
        const { plan } = z.strictObject({ plan: paid }).parse(body);
        return { to: await checkout(pool, service, user, settings.origin, plan) };
      }
      z.strictObject({}).parse(body);
      return { to: await portal(pool, service, user, settings.origin) };
    }
    return { to: await featureAction(pool, user, path, body, req.query) };
  });
}
