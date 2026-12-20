import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import Fastify from "fastify";
import { z } from "zod";
import type { Pool } from "pg";
import type { Config } from "./config.js";
import { Problem } from "./db.js";
import { identity } from "./identity/auth.js";
import { accounts } from "./identity/routes.js";
import { provider, receive } from "./billing/stripe.js";
import { dashboard } from "./dashboard.js";
import { Landing } from "./ui/public.js";
import { documentPage, Top } from "./ui/layout.js";
import { Example } from "./tasks/routes.js";
import { guides } from "./ui/docs.js";
import { observe } from "./observe.js";

export function server(
  pool: Pool,
  settings: Config,
  service = settings.stripe ? provider(settings.stripe) : undefined,
) {
  const app = Fastify({
    bodyLimit: 32000,
    genReqId: () => randomUUID(),
    requestIdHeader: false,
    routerOptions: { ignoreTrailingSlash: true },
  });
  const auth = identity(pool, settings);
  app.addHook("onRequest", async (req, res) => {
    res.headers({
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Request-Id": req.id,
      "Content-Security-Policy":
        "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
    });
    if (settings.local && req.headers.host !== new URL(settings.origin).host)
      throw new Problem(403, "Use the configured APP_URL.");
    if (
      req.method === "POST" &&
      req.url !== "/webhooks/stripe" &&
      req.headers.origin !== settings.origin
    )
      throw new Problem(403, "Open this form on the configured origin.");
  });
  app.addHook("onResponse", async (req, res) => {
    void observe(settings, req.id, res.statusCode, req.url === "/");
  });
  app.setErrorHandler((error, req, res) => {
    let problem = new Problem(500, "Something went wrong. Please retry.");
    if (error instanceof Problem) problem = error;
    else if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      problem = new Problem(
        400,
        [issue?.path.join("."), issue?.message].filter(Boolean).join(" · "),
      );
    } else if (
      error instanceof Error &&
      "statusCode" in error &&
      typeof error.statusCode === "number" &&
      error.statusCode < 500
    )
      problem = new Problem(error.statusCode, "Check the request format.");
    res.status(problem.status);
    if (req.method === "GET")
      return res.type("text/html").send(
        documentPage(
          "Request failed",
          <>
            <Top />
            <main id="main" className="wrap">
              <h1>{problem.message}</h1>
              <a href="/dashboard">Return to dashboard</a>
            </main>
          </>,
        ),
      );
    return res.send({ error: problem.message, requestId: req.id });
  });
  const assets = [
    ["style.css", "text/css", "public/style.css"],
    ["client.js", "text/javascript", "public/client.js"],
    ["mark.svg", "image/svg+xml", "public/mark.svg"],
    ...["inter", "space-grotesk"].map(
      (font) =>
        [
          `${font}.woff2`,
          "font/woff2",
          `node_modules/@fontsource-variable/${font}/files/${font}-latin-wght-normal.woff2`,
        ] as const,
    ),
  ] as const;
  for (const [name, type, path] of assets) {
    const file = readFileSync(path);
    app.get(`/${name}`, async (_, res) =>
      res.header("Cache-Control", "public,max-age=600").type(type).send(file),
    );
  }
  app.addContentTypeParser(
    "application/x-www-form-urlencoded",
    { parseAs: "string" },
    (_, text, done) => done(null, Object.fromEntries(new URLSearchParams(String(text)))),
  );
  app.get("/", async (_, res) =>
    res.type("text/html").send(documentPage("Home", <Landing example={<Example />} />)),
  );
  app.get("/health", async () => {
    await pool.query("SELECT 1 FROM orion_versions LIMIT 1");
    return { ok: true };
  });
  app.register(async (webhook) => {
    webhook.removeContentTypeParser("application/json");
    webhook.addContentTypeParser("application/json", { parseAs: "buffer" }, (_, body, done) =>
      done(null, body),
    );
    webhook.post("/webhooks/stripe", { bodyLimit: 1024 * 1024 }, async (req) => {
      if (!service) throw new Problem(503, "Stripe is disabled.");
      if (!Buffer.isBuffer(req.body)) throw new Problem(400, "Expected JSON.");
      await receive(pool, service, req.body, String(req.headers["stripe-signature"] ?? ""));
      return { received: true };
    });
  });
  accounts(app, pool, auth, settings);
  dashboard(app, pool, auth, settings, service);
  guides(app);
  return app;
}
