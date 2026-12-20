import { resources } from "./resources.js";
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

export function assets(app: FastifyInstance) {
  for (const [name, type, encoded] of resources) {
    const file = Buffer.from(encoded, "base64");
    app.get(`/${name}`, async (_, res) =>
      res.header("Cache-Control", "public,max-age=600").type(type).send(file),
    );
  }
}
