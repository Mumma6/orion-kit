import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyServerOptions } from "fastify";

import { z } from "zod";
import { Problem } from "@workspace/types/errors";
import { observe } from "@workspace/observability";
import type { HttpConfig } from "@workspace/config/origins";

export const httpOptions: FastifyServerOptions = {
  bodyLimit: 32000,
  requestTimeout: 30000,
  connectionTimeout: 30000,
  maxRequestsPerSocket: 1000,
  genReqId: () => randomUUID(),
  requestIdHeader: false,
  routerOptions: { ignoreTrailingSlash: true },
};

export function http(
  app: FastifyInstance,
  settings: HttpConfig,
  {
    webhook = false,
    landing = false,
    renderError,
  }: { webhook?: boolean; landing?: boolean; renderError?: (text: string) => string } = {},
) {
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
      !(webhook && req.url === "/webhooks/stripe") &&
      req.headers.origin !== settings.origin
    )
      throw new Problem(403, "Open this form on the configured origin.");
  });
  app.addHook("onResponse", async (req, res) => {
    void observe(settings, req.id, res.statusCode, landing && req.url === "/");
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
    if (req.method === "GET" && renderError)
      return res.type("text/html").send(renderError(problem.message));
    return res.send({ error: problem.message, requestId: req.id });
  });
}

export function readiness(app: FastifyInstance, ready: () => Promise<boolean>) {
  app.get("/live", async () => ({ ok: true }));
  app.get("/health", async (_, res) => {
    try {
      if (await ready()) return { ok: true };
    } catch {
      // Never expose connection details or a provider error to an HTTP caller.
    }
    return res.code(503).send({ ok: false });
  });
}
export function listenOptions(settings: HttpConfig) {
  return {
    port: settings.port,
    host: settings.local ? new URL(settings.origin).hostname.replace(/^\[|\]$/g, "") : "0.0.0.0",
  };
}
export function shutdown(app: FastifyInstance, settings: HttpConfig) {
  console.log(`Ready on ${settings.origin}`);
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, async () => {
      await app.close();
    });
}
