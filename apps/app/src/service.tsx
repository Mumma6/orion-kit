import type { FastifyInstance } from "fastify";
import { ready } from "@workspace/database";
import { http, readiness } from "@workspace/http";
import { assets, renderError } from "@workspace/ui/assets";
import type { Pool } from "pg";
import type { Config } from "@workspace/config/server";
import { identity } from "@workspace/auth";
import { billing } from "@workspace/payment";
import { accounts } from "./routes.js";
import { dashboard } from "./dashboard.js";

export function server(
  app: FastifyInstance,
  pool: Pool,
  settings: Config,
  service = billing(pool, settings),
) {
  http(app, settings, { renderError });
  const auth = identity(pool, settings);
  assets(app);
  readiness(app, () => ready(pool));
  app.get("/", async (_, res) => res.redirect("/dashboard"));
  app.addContentTypeParser(
    "application/x-www-form-urlencoded",
    { parseAs: "string" },
    (_, text, done) => done(null, Object.fromEntries(new URLSearchParams(String(text)))),
  );
  accounts(app, pool, auth, settings);
  dashboard(app, pool, auth, settings, service);
  return app;
}
