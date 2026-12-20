import type { FastifyInstance } from "fastify";
import { endpoint, serviceOrigin } from "@workspace/config/origins";
import { http } from "@workspace/http";
import { assets, renderError } from "@workspace/ui/assets";
import { guides } from "./guides.js";

export function docs(app: FastifyInstance, env: NodeJS.ProcessEnv) {
  const settings = endpoint("docs", env);
  http(app, settings, { renderError });
  assets(app);
  guides(app, settings.preview);
  app.get("/health", async () => ({ ok: true }));
  app.get("/", async (_, res) => res.redirect("/docs"));
  app.get("/home", async (_, res) => res.redirect("/docs"));
  if (!settings.preview) {
    const workspace = serviceOrigin(env, "app", settings.local);
    if (workspace === settings.origin) throw Error("Set separate DOCS_URL and APP_URL.");
    for (const path of ["/login", "/signup"])
      app.get(path, async (_, res) => res.redirect(workspace + path));
  }
  for (const path of [
    "/architecture/*",
    "/getting-started/*",
    "/guide/*",
    "/packages/*",
    "/apps/*",
    "/reference/*",
  ]) {
    app.get(path, async (req, res) => res.redirect(`/docs${req.url}`, 308));
  }
  return { app, settings };
}
