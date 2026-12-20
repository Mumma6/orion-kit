import type { FastifyInstance } from "fastify";
import { readFileSync } from "node:fs";
import { marked } from "marked";
import { documentPage, Top } from "./layout.js";

const chapters = [
  ["", "Quick start", "start"],
  ["architecture", "Architecture", "architecture"],
  ["customize", "Customization", "customize"],
  ["billing", "Billing", "billing"],
  ["operations", "Operations", "operations"],
  ["migration", "Migration", "migration"],
];
export function guides(app: FastifyInstance) {
  for (const [slug, label, file] of chapters) {
    const path = slug ? `/docs/${slug}` : "/docs";
    const html = marked.parse(readFileSync(`docs/${file}.md`, "utf8"), { async: false });
    app.get(path, async (_, res) =>
      res.type("text/html").send(
        documentPage(
          label ?? "Docs",
          <>
            <Top />
            <main id="main" className="wrap docs">
              <nav>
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
              {/* biome-ignore lint/security/noDangerouslySetInnerHtml: only allowlisted, repository-owned Markdown is rendered here. */}
              <article dangerouslySetInnerHTML={{ __html: html }} />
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
