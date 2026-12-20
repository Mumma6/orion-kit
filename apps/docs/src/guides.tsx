import type { FastifyInstance } from "fastify";
import { readFileSync } from "node:fs";
import { marked } from "marked";
import { documentPage, Top } from "@workspace/ui/layout";

export const chapters = [
  ["", "Quick start", "start"],
  ["architecture", "Architecture", "architecture"],
  ["customize", "Customization", "customize"],
  ["billing", "Billing", "billing"],
  ["operations", "Operations", "operations"],
  ["migration", "Migration", "migration"],
] as const;
export function guides(app: FastifyInstance, { preview = false, hasWorkspace = false } = {}) {
  for (const [slug, label, file] of chapters) {
    const path = slug ? `/docs/${slug}` : "/docs";
    const html = marked.parse(
      readFileSync(new URL(`../content/${file}.md`, import.meta.url), "utf8"),
      { async: false },
    );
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
