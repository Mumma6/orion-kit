import Fastify from "fastify";
import { endpoint, readOnly } from "@workspace/config/origins";
import { loadLocal, config } from "@workspace/config/server";
import { database } from "@workspace/database";
import { httpOptions, listenOptions, shutdown } from "@workspace/http";
import { server } from "./service.js";
import { preview } from "./preview.js";

const app = Fastify(httpOptions);
function configure() {
  loadLocal();
  if (readOnly(process.env)) {
    const settings = endpoint("app", process.env);
    preview(app, settings);
    return settings;
  }
  const settings = config(process.env);
  const pool = database(settings.db);
  server(app, pool, settings);
  app.addHook("onClose", () => pool.end());
  return settings;
}
const settings = configure();
await app.listen(listenOptions(settings));
shutdown(app, settings);
