import type { FastifyInstance } from "fastify";
import { publicRoutes } from "@workspace/config/origins";
import { http } from "@workspace/http";
import { assets, renderError } from "@workspace/ui/assets";
import { guides } from "./guides.js";

export function docs(app: FastifyInstance, env: NodeJS.ProcessEnv) {
  const { settings, workspace } = publicRoutes("docs", env);
  http(app, settings, { renderError });
  assets(app);
  guides(app, { preview: settings.preview, hasWorkspace: Boolean(workspace) });
  app.get("/health", async () => ({ ok: true }));
  app.get("/", async (_, res) => res.redirect("/docs"));
  app.get("/home", async (_, res) => res.redirect("/docs"));
  for (const path of ["/login", "/signup"])
    app.get(path, async (_, res) => res.redirect(workspace ? workspace + path : "/docs"));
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
