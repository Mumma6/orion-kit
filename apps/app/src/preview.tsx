import type { FastifyInstance } from "fastify";
import { http } from "@workspace/http";
import type { HttpConfig } from "@workspace/config/origins";
import { brand } from "@workspace/config/brand";
import { assets, renderError } from "@workspace/ui/assets";
import { documentPage, Logo, Scene, Theme } from "@workspace/ui/layout";

export function preview(app: FastifyInstance, settings: HttpConfig) {
  http(app, settings, { renderError });
  assets(app);
  app.get("/live", async () => ({ ok: true }));
  app.get("/health", async (_, res) =>
    res.code(503).send({ ok: false, reason: "No database in PR previews" }),
  );
  const page = documentPage(
    "Workspace preview",
    <>
      <div className="top wrap">
        <Logo />
        <Theme />
      </div>
      <main id="main" className="auth wrap">
        <section>
          <p className="kicker">Read-only preview</p>
          <h1>Private workspace</h1>
          <p>
            Sign-in and saved changes require an isolated database. Run the workspace locally to try
            them with a test account.
          </p>
          <a className="btn primary" href={`${brand.repository}#start-locally`}>
            Local setup
          </a>
        </section>
        <div className="sky">
          <Scene />
        </div>
      </main>
    </>,
  );
  for (const path of ["/", "/signup", "/login", "/dashboard", "/dashboard/*"])
    app.get(path, async (_, res) => res.type("text/html").send(page));
  return app;
}
