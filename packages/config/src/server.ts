import { existsSync } from "node:fs";
import { z } from "zod";
import { fileURLToPath } from "node:url";
import { endpoint, read, localFile, loopback } from "./origins.js";
export function loadLocal() {
  if (!process.env.APP_ENV && !process.env.VERCEL_ENV && existsSync(localFile))
    process.loadEnvFile(fileURLToPath(localFile));
}
export function localDatabase(url: string | undefined, test = false) {
  const name = test ? "orion_test" : "orion_local";
  const message = `Set ${test ? "TEST_DATABASE_URL" : "DATABASE_URL"} to a loopback PostgreSQL URL for ${name} without query parameters.`;
  if (!url || !URL.canParse(url)) throw Error(message);
  const u = new URL(url);
  if (
    !["postgresql:", "postgres:"].includes(u.protocol) ||
    !loopback(u.hostname) ||
    u.search ||
    u.hash ||
    u.pathname !== `/${name}` ||
    !u.username
  )
    throw Error(message);
  return url;
}

function backend(service: "app" | "api", env: NodeJS.ProcessEnv) {
  const base = endpoint(service, env);
  if (base.preview) throw Error("Read-only previews cannot initialize a database.");
  const { mode, local } = base;
  const need = <T>(key: string, schema: z.ZodType<T>) => read(env, key, schema);
  const db = need("DATABASE_URL", z.url().regex(/^postgres(ql)?:\/\//));
  if (local) localDatabase(db, mode === "test");
  else if (loopback(new URL(db).hostname)) throw Error("Use an isolated hosted DATABASE_URL.");
  if (
    !local &&
    [...new URL(db).searchParams.keys()].some((k) => !["sslmode", "application_name"].includes(k))
  )
    throw Error("Check DATABASE_URL connection options.");
  if (
    !local &&
    new URL(db).searchParams.has("sslmode") &&
    new URL(db).searchParams.get("sslmode") !== "verify-full"
  )
    throw Error("Use sslmode=verify-full for hosted PostgreSQL.");
  const stripe =
    need("STRIPE_ENABLED", z.enum(["true", "false"]).default("false")) === "true"
      ? {
          key: need(
            "STRIPE_SECRET_KEY",
            z
              .string()
              .startsWith(mode === "production" ? "sk_live_" : "sk_test_")
              .min(12),
          ),
          webhook: need("STRIPE_WEBHOOK_SECRET", z.string().startsWith("whsec_").min(12)),
          pro: need("STRIPE_PRICE_PRO", z.string().regex(/^price_\w+$/)),
          enterprise: need("STRIPE_PRICE_ENTERPRISE", z.string().regex(/^price_\w+$/)),
        }
      : undefined;
  if (stripe && stripe.pro === stripe.enterprise)
    throw Error("Use distinct STRIPE_PRICE_PRO and STRIPE_PRICE_ENTERPRISE.");

  return { ...base, db, stripe };
}
export const apiConfig = (env: NodeJS.ProcessEnv) => backend("api", env);
export type ApiConfig = ReturnType<typeof apiConfig>;
export function config(env: NodeJS.ProcessEnv) {
  const base = backend("app", env);
  const { local } = base;
  const need = <T>(key: string, schema: z.ZodType<T>) => read(env, key, schema);
  const secret = need("AUTH_SECRET", z.string().min(32));
  const mail = need(
    "MAIL_MODE",
    z.enum(["capture", "resend", "disabled"]).default(local ? "capture" : "disabled"),
  );
  if (mail === "capture" && !local) throw Error("MAIL_MODE=capture requires local or test.");
  const resend =
    mail === "resend"
      ? {
          key: need("RESEND_API_KEY", z.string().startsWith("re_").min(10)),
          from: need("MAIL_FROM", z.email()),
        }
      : undefined;
  return { ...base, secret, mail, resend };
}
export type Config = ReturnType<typeof config>;
