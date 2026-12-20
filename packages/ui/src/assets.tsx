import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import type { FastifyInstance } from "fastify";
import { documentPage, Logo, Theme } from "./layout.js";

export function renderError(message: string) {
  return documentPage(
    "Request failed",
    <>
      <div className="top wrap">
        <Logo />
        <Theme />
      </div>
      <main id="main" className="wrap">
        <h1>{message}</h1>
        <a href="/">Go back home</a>
      </main>
    </>,
  );
}

// Explicit allowlist. Resolve from the package, independently of the caller's working directory.
export function assets(app: FastifyInstance) {
  const require = createRequire(import.meta.url);
  const files = [
    ["style.css", "text/css", new URL("../public/style.css", import.meta.url)],
    ["client.js", "text/javascript", new URL("../public/client.js", import.meta.url)],
    ["mark.svg", "image/svg+xml", new URL("../public/mark.svg", import.meta.url)],
    [
      "inter.woff2",
      "font/woff2",
      require.resolve("@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"),
    ],
    [
      "space-grotesk.woff2",
      "font/woff2",
      require.resolve(
        "@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
      ),
    ],
  ] as const;
  for (const [name, type, path] of files) {
    const file = readFileSync(path);
    app.get(`/${name}`, async (_, res) =>
      res.header("Cache-Control", "public,max-age=600").type(type).send(file),
    );
  }
}
