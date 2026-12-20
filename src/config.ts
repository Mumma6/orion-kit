import { existsSync } from "node:fs";
import { z } from "zod";

export function loadLocal() {
  if (existsSync(".env") && !process.env.APP_ENV) process.loadEnvFile();
}

export const loopback = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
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
export function config(env: NodeJS.ProcessEnv) {
  function need<T>(key: string, schema: z.ZodType<T>) {
    const result = schema.safeParse(env[key]);
    if (!result.success)
      throw Error(`Check ${key} in your environment. For local setup run pnpm setup:local.`);
    return result.data;
  }
  const mode = need("APP_ENV", z.enum(["local", "test", "preview", "production"]));
  const local = mode === "local" || mode === "test";
  const origin = need(
    "APP_URL",
    z.url().refine((v) => {
      const u = new URL(v);
      return (
        v === u.origin &&
        (local
          ? loopback(u.hostname) && u.protocol === "http:"
          : !loopback(u.hostname) && u.protocol === "https:")
      );
    }),
  );
  const db = need("DATABASE_URL", z.url().regex(/^postgres(ql)?:\/\//));
  if (local) localDatabase(db, mode === "test");
  else if (loopback(new URL(db).hostname)) throw Error("Use an isolated hosted DATABASE_URL.");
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
  const axiom =
    env.AXIOM_TOKEN || env.AXIOM_DATASET
      ? {
          key: need("AXIOM_TOKEN", z.string().min(8)),
          dataset: need("AXIOM_DATASET", z.string().regex(/^[\w-]+$/)),
        }
      : undefined;
  const posthog =
    env.POSTHOG_KEY || env.POSTHOG_HOST
      ? {
          key: need("POSTHOG_KEY", z.string().min(8)),
          host: need(
            "POSTHOG_HOST",
            z.enum(["https://us.i.posthog.com", "https://eu.i.posthog.com"]),
          ),
        }
      : undefined;
  return {
    mode,
    local,
    origin,
    db,
    secret,
    mail,
    resend,
    stripe,
    axiom,
    posthog,
    port: need(
      "PORT",
      z.coerce
        .number()
        .int()
        .min(1)
        .max(65535)
        .default(Number(new URL(origin).port || 3000)),
    ),
  };
}
export type Config = ReturnType<typeof config>;
