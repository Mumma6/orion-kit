import "server-only";
import { after } from "next/server";
import { observe } from "@workspace/observability";

import { identity } from "@workspace/auth";
import { withDatabase, type Database } from "@workspace/database";
import { telemetry, serverConfig, type ServerConfig } from "@workspace/config/server";
import { isProblem, problem } from "@workspace/contracts/errors";

type Params = Record<string, string>;
type Context<P> = {
  request: Request;
  db: Database;
  settings: ServerConfig;
  requestId: string;
  params: P;
};
type Actor = { id: string; name: string; email: string };
type Handler<C> = (context: C) => Promise<Response>;
export function route<P extends Params = Params>(
  action: Handler<Context<P>>,
  options: { webhook?: boolean } = {},
) {
  return async (request: Request, segment: { params: Promise<P> }) => {
    const requestId = crypto.randomUUID();
    let response: Response;
    const start = performance.now();
    let targets: ReturnType<typeof telemetry> = {};

    try {
      if (process.env.VERCEL_ENV === "preview")
        throw problem(503, "Private services are disabled in previews.");
      const settings = serverConfig();
      targets = telemetry(process.env, (sink) =>
        console.error(JSON.stringify({ requestId, configuration: sink })),
      );
      if (
        request.method !== "GET" &&
        !options.webhook &&
        request.headers.get("origin") !== settings.origin
      )
        throw problem(403, "Return to the workspace before submitting.");
      const params = await segment.params;
      response = await withDatabase(settings.database, (db) =>
        action({ db, request, settings, requestId, params }),
      );
    } catch (error) {
      const safe = isProblem(error);
      response = Response.json(
        {
          error: safe ? error.message : "Service unavailable.",
          code: safe ? error.code : undefined,
          requestId,
        },
        { status: safe ? error.status : 503 },
      );
    }
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Request-Id", requestId);
    const path = new URL(request.url).pathname
      .replace(/^\/api\/tasks\/.+$/, "/api/tasks/:id")
      .replace(/^\/api\/auth\/.+$/, "/api/auth");
    const operation = request.method + " " + path;
    const status = response.status;
    const durationMs = Math.round(performance.now() - start);
    after(() => observe(targets, { requestId, operation, status, durationMs }));
    return response;
  };
}
export function authenticated<P extends Params = Params>(
  action: Handler<Context<P> & { actor: Actor }>,
) {
  return route<P>(async (context) => {
    const { db, settings, request } = context;
    const actor = await identity(db, settings).session(request.headers);
    if (!actor) throw problem(401, "Sign in to continue.");
    const expected = request.headers.get("x-orion-actor");
    if ((expected !== null || request.method !== "GET") && expected !== actor.id)
      throw problem(409, "Your account changed. Reload to continue.", "ACCOUNT_CHANGED");
    return action({ ...context, actor });
  });
}
