import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

export function loadLocal(root: string, keys?: readonly string[]) {
  const path = resolve(root, ".env");
  if (
    process.env.VERCEL_ENV ||
    (process.env.APP_ENV && process.env.APP_ENV !== "local") ||
    !existsSync(path)
  )
    return;
  if (!keys) return process.loadEnvFile(path);
  const file = parseEnv(readFileSync(path, "utf8"));
  for (const key of keys) {
    const value = file[key];
    if (value !== undefined) process.env[key] ??= value;
  }
}
