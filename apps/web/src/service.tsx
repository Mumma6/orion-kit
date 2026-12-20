import type { FastifyInstance } from "fastify";
import { endpoint, serviceOrigin } from "@workspace/config/origins";
import { brand } from "@workspace/config/brand";
import { http } from "@workspace/http";
import { assets, renderError } from "@workspace/ui/assets";
import { documentPage } from "@workspace/ui/layout";
import { Landing } from "./landing.js";
import { Example } from "./example.js";

export function web(app: FastifyInstance, env: NodeJS.ProcessEnv) {
  const settings = endpoint("web", env);
  http(app, settings, { landing: true, renderError });
  assets(app);
  const html = documentPage("Home", <Landing preview={settings.preview} example={<Example />} />);
  app.get("/", async (_, res) => res.type("text/html").send(html));
  app.get("/health", async () => ({ ok: true }));
  const help = settings.preview
    ? `${brand.repository}#start-locally`
    : `${serviceOrigin(env, "docs", settings.local)}/docs`;
  for (const path of ["/docs", "/docs/*"])
    app.get(path, async (req, res) =>
      res.redirect(settings.preview ? help : help + req.url.slice(5)),
    );
  const workspace = settings.preview ? null : serviceOrigin(env, "app", settings.local);
  if (workspace === settings.origin || help === `${settings.origin}/docs`)
    throw Error("Set separate WEB_URL, APP_URL and DOCS_URL.");
  for (const path of [
    "/login",
    "/signup",
    "/forgot",
    "/reset",
    "/verify",
    "/dashboard",
    "/dashboard/*",
  ]) {
    app.get(path, async (req, res) => res.redirect(workspace ? workspace + req.url : help));
  }
  return { app, settings };
}
