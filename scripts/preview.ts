import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import Fastify from "fastify";
import { z } from "zod";
import { assets } from "../src/ui/assets.js";
import { chapters } from "../src/ui/docs.js";
import { publicPages } from "../src/server.js";

// Legacy project roots are public previews only. Never replace a live site with a read-only build.
if ((process.env.VERCEL || process.env.VERCEL_ENV) && process.env.VERCEL_ENV !== "preview") {
  throw Error(
    "Use the repository root and the configured Node service for production. See docs/operations.md.",
  );
}
const target = z.enum(["web", "app", "api", "docs"]).parse(process.argv[2]);
const output = join("apps", target, "dist");
mkdirSync(join(output, "docs"), { recursive: true });
for (const [name, , path] of assets) copyFileSync(path, join(output, name));
const app = Fastify();
publicPages(app, true);
const paths = ["/", ...chapters.map(([slug]) => (slug ? `/docs/${slug}` : "/docs"))];
for (const path of paths) {
  const page = await app.inject(path);
  if (page.statusCode !== 200 || !page.body.includes("<h1>"))
    throw Error(`Failed to render ${path}`);
  if (path === "/") writeFileSync(join(output, "home.html"), page.body);
  const file = path === "/" ? "index.html" : `${path.slice(1)}.html`;
  writeFileSync(join(output, file), page.body);
}
await app.close();
