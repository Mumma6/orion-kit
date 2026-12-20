import { existsSync, readFileSync } from "node:fs";
import { z } from "zod";
import { loadLocal } from "@workspace/config/local";
import { localUrl } from "@workspace/database";
import { origins } from "../e2e/environment";
loadLocal(".");
localUrl(process.env.TEST_DATABASE_URL, "test");
// Rewrites live in build artifacts. Runtime values cannot redirect a staged build back to localhost.
const destinations = z.array(z.object({ source: z.string(), destination: z.string() }));
function checkBuild(name: "app" | "web", expected: Record<string, string>) {
  const path = `apps/${name}/.next/routes-manifest.json`;
  if (!existsSync(path)) throw Error("Run pnpm build before the browser suite.");
  const manifest = z
    .object({ rewrites: z.object({ afterFiles: destinations }), redirects: destinations })
    .parse(JSON.parse(readFileSync(path, "utf8")));
  const routes = [...manifest.rewrites.afterFiles, ...manifest.redirects];
  for (const [source, target] of Object.entries(expected)) {
    if (routes.find((route) => route.source === source)?.destination !== target)
      throw Error(`Rebuild ${name} with local origins before testing. Run pnpm build.`);
  }
}
checkBuild("app", { "/api/:path*": origins.API_URL + "/api/:path*" });
checkBuild("web", {
  "/docs/:path*": origins.DOCS_URL + "/docs/:path*",
  "/login": origins.APP_URL + "/login",
});
