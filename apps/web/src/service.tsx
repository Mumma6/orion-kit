import type { FastifyInstance } from "fastify";
import { publicRoutes } from "@workspace/config/origins";
import { brand } from "@workspace/config/brand";
import { http } from "@workspace/http";
import { assets, renderError } from "@workspace/ui/assets";
import { documentPage } from "@workspace/ui/layout";
import { Landing } from "./landing.js";
import { Example } from "./example.js";

export function web(app: FastifyInstance, env: NodeJS.ProcessEnv) {
  const { settings, workspace, guides } = publicRoutes("web", env);
  http(app, settings, { landing: true, renderError });
  assets(app);
  const html = documentPage(
    "Home",
    <Landing hasWorkspace={Boolean(workspace)} preview={settings.preview} example={<Example />} />,
  );
  app.get("/", async (_, res) => res.type("text/html").send(html));
  app.get("/health", async () => ({ ok: true }));
  for (const path of ["/docs", "/docs/*"])
    app.get(path, async (req, res) =>
      res.redirect(guides ? guides + req.url : `${brand.repository}#start-locally`),
    );
  for (const path of [
    "/login",
    "/signup",
    "/forgot",
    "/reset",
    "/verify",
    "/dashboard",
    "/dashboard/*",
  ]) {
    app.get(path, async (req, res) =>
      res.redirect(workspace ? workspace + req.url : "/#quickstart"),
    );
  }
  return { app, settings };
}
