import type { FastifyInstance } from "fastify";
import { http } from "@workspace/http";
import type { HttpConfig } from "@workspace/config/origins";

export function preview(app: FastifyInstance, settings: HttpConfig) {
  http(app, settings, { webhook: true });
  app.get("/", async () => ({
    service: "api",
    mode: "read-only preview",
    database: false,
    billing: false,
  }));
  app.get("/live", async () => ({ ok: true }));
  app.get("/health", async (_, res) =>
    res.code(503).send({ ok: false, reason: "No database in PR previews" }),
  );
  app.post("/webhooks/stripe", async (_, res) =>
    res.code(503).send({ error: "Billing disabled in PR previews" }),
  );
  return app;
}
