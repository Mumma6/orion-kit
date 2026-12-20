import type { FastifyInstance } from "fastify";
import { resources as chapters } from "./resources.js";
import { marked } from "marked";
import { documentPage, Top } from "@workspace/ui/layout";

export function guides(app: FastifyInstance, { preview = false, hasWorkspace = false } = {}) {
  for (const [slug, label, markdown] of chapters) {
    const path = slug ? `/docs/${slug}` : "/docs";
    const html = marked.parse(markdown, { async: false });
    app.get(path, async (_, res) =>
      res.type("text/html").send(
        documentPage(
          label,
          <>
            <Top hasWorkspace={hasWorkspace} />
            <main id="main" className="wrap docs">
              <nav id="quickstart">
                {chapters.map(([key, title]) => (
                  <a
                    key={key}
                    href={key ? `/docs/${key}` : "/docs"}
                    aria-current={key === slug ? "page" : undefined}
                  >
                    {title}
                  </a>
                ))}
              </nav>
              <article>
                {preview && (
                  <p role="status">
                    Public preview. Run the kit locally to sign in and save changes.
                  </p>
                )}
                {/* biome-ignore lint/security/noDangerouslySetInnerHtml: only allowlisted, repository-owned Markdown is rendered here. */}
                <div className="guide" dangerouslySetInnerHTML={{ __html: html }} />
              </article>
            </main>
          </>,
        ),
      ),
    );
  }
  app.get("/docs/*", async (req, res) => {
    const path = req.url.split("?")[0] ?? "";
    const destination = path.includes("stripe")
      ? "billing"
      : path.includes("custom")
        ? "customize"
        : /deployment|environment|troubleshooting/.test(path)
          ? "operations"
          : /architecture|apps|packages/.test(path)
            ? "architecture"
            : "";
    return res.redirect(destination ? `/docs/${destination}` : "/docs", 308);
  });
}
