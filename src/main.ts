import { config, loadLocal } from "./config.js";
import { database } from "./db.js";
import { server } from "./server.js";
loadLocal();
const settings = config(process.env);
const pool = database(settings.db);
const app = server(pool, settings);
await app.listen({
  port: settings.port,
  host: settings.local ? new URL(settings.origin).hostname.replace(/^\[|\]$/g, "") : "0.0.0.0",
});
console.log(`Ready on ${settings.origin}`);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, async () => {
    await app.close();
    await pool.end();
  });
