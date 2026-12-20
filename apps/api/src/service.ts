import type { FastifyInstance } from "fastify";
import { ready } from "@workspace/database";
import type { Pool } from "pg";
import type { ApiConfig } from "@workspace/config/server";
import { http, readiness } from "@workspace/http";
import { Problem } from "@workspace/database";
import { billing } from "@workspace/payment";

export function api(
  app: FastifyInstance,
  pool: Pool,
  settings: ApiConfig,
  service = billing(pool, settings),
) {
  http(app, settings, { webhook: true });
  readiness(app, () => ready(pool));
  app.get("/", async () => ({
    service: "api",
    webhook: "/webhooks/stripe",
    billing: service.enabled,
  }));
  app.register(async (webhook) => {
    webhook.removeContentTypeParser("application/json");
    webhook.addContentTypeParser("application/json", { parseAs: "buffer" }, (_, body, done) =>
      done(null, body),
    );
    webhook.post("/webhooks/stripe", { bodyLimit: 1024 * 1024 }, async (req) => {
      if (!service.enabled) throw new Problem(503, "Stripe is disabled.");
      if (!Buffer.isBuffer(req.body)) throw new Problem(400, "Expected JSON.");
      await service.receive(req.body, String(req.headers["stripe-signature"] ?? ""));
      return { received: true };
    });
  });
  return app;
}
