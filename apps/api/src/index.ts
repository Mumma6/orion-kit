import { endpoint, readOnly } from "@workspace/config/origins";
import { loadLocal, apiConfig } from "@workspace/config/server";
import { database } from "@workspace/database";
import { listenOptions, shutdown } from "@workspace/http";
import { api } from "./service.js";
import { preview } from "./preview.js";

function createService() {
  loadLocal();
  if (readOnly(process.env)) {
    const settings = endpoint("api", process.env);
    return { app: preview(settings), settings };
  }
  const settings = apiConfig(process.env);
  const pool = database(settings.db);
  const app = api(pool, settings);
  app.addHook("onClose", () => pool.end());
  return { app, settings };
}
const { app, settings } = createService();
await app.listen(listenOptions(settings));
shutdown(app, settings);
