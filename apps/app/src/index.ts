import { endpoint, readOnly } from "@workspace/config/origins";
import { loadLocal, config } from "@workspace/config/server";
import { database } from "@workspace/database";
import { listenOptions, shutdown } from "@workspace/http";
import { server } from "./service.js";
import { preview } from "./preview.js";

function createService() {
  loadLocal();
  if (readOnly(process.env)) {
    const settings = endpoint("app", process.env);
    return { app: preview(settings), settings };
  }
  const settings = config(process.env);
  const pool = database(settings.db);
  const app = server(pool, settings);
  app.addHook("onClose", () => pool.end());
  return { app, settings };
}
const { app, settings } = createService();
await app.listen(listenOptions(settings));
shutdown(app, settings);
