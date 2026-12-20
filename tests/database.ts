import { randomBytes } from "node:crypto";
import { loadLocal, localDatabase, config } from "../src/config.js";
loadLocal();
export function testConfig() {
  const db = localDatabase(process.env.TEST_DATABASE_URL, true);
  return config({
    APP_ENV: "test",
    APP_URL: "http://127.0.0.1:3955",
    DATABASE_URL: db,
    AUTH_SECRET: randomBytes(32).toString("hex"),
  });
}
