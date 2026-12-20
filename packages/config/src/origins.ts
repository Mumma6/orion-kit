import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { z } from "zod";

export const localFile = new URL("../../../.env", import.meta.url);
export const loopback = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
export const readOnly = (env: NodeJS.ProcessEnv) => env.VERCEL_ENV === "preview";

export function read<T>(env: NodeJS.ProcessEnv, key: string, schema: z.ZodType<T>) {
  const result = schema.safeParse(env[key]);
  if (!result.success)
    throw Error(`Check ${key} in your environment. For local setup run pnpm setup:local.`);
  return result.data;
}

const defaults = { app: 3001, api: 3002, web: 3000, docs: 3004 };
type Service = keyof typeof defaults;

export function serviceOrigin(env: NodeJS.ProcessEnv, service: Service, local: boolean) {
  const key = `${service.toUpperCase()}_URL`;
  const port =
    service === "web" && env.APP_URL === "http://127.0.0.1:3000" ? 3001 : defaults[service];
  if (local && !env[key]) return `http://127.0.0.1:${port}`;
  return read(
    env,
    key,
    z.string().refine((value) => {
      const u = URL.parse(value);
      if (!u) return false;
      return (
        value === u.origin &&
        (local
          ? loopback(u.hostname) && u.protocol === "http:"
          : !loopback(u.hostname) && u.protocol === "https:")
      );
    }),
  );
}

// Public services read only routing and optional telemetry keys from the local setup.
export function publicEnv() {
  if (process.env.APP_ENV || process.env.VERCEL_ENV || !existsSync(localFile)) return process.env;
  const file = parseEnv(readFileSync(localFile, "utf8"));
  const keys = [
    "APP_ENV",
    "APP_URL",
    "API_URL",
    "WEB_URL",
    "DOCS_URL",
    "AXIOM_TOKEN",
    "AXIOM_DATASET",
    "POSTHOG_KEY",
    "POSTHOG_HOST",
  ];
  return { ...Object.fromEntries(keys.map((k) => [k, file[k]])), ...process.env };
}

export function endpoint(service: Service, env: NodeJS.ProcessEnv) {
  if (readOnly(env)) {
    const origin = read(env, "VERCEL_URL", z.string().regex(/^[a-z0-9.-]+$/i));
    return {
      mode: "preview" as const,
      local: false,
      preview: true,
      origin: `https://${origin}`,
      port: read(env, "PORT", z.coerce.number().int().min(1).max(65535).default(defaults[service])),
      axiom: undefined,
      posthog: undefined,
    };
  }
  const need = <T>(key: string, schema: z.ZodType<T>) => read(env, key, schema);
  const mode = need("APP_ENV", z.enum(["local", "test", "preview", "production"]));
  if (env.VERCEL_ENV === "production" && mode !== "production")
    throw Error("Check APP_ENV for production.");
  const local = mode === "test" || mode === "local";
  const origin = serviceOrigin(env, service, local);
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
    preview: false,
    origin,
    axiom,
    posthog,
    port: need(
      "PORT",
      z.coerce
        .number()
        .int()
        .min(1)
        .max(65535)
        .default(Number(new URL(origin).port || defaults[service])),
    ),
  };
}

// Only public, database-free services can start without an explicit production configuration.
export function publicRoutes(service: "web" | "docs", env: NodeJS.ProcessEnv) {
  const hosted = env.VERCEL_ENV === "production";
  let runtime = env;
  if (hosted) {
    const key = service === "web" ? "WEB_URL" : "DOCS_URL";
    const hostKey =
      env.VERCEL_PROJECT_PRODUCTION_URL === undefined
        ? "VERCEL_URL"
        : "VERCEL_PROJECT_PRODUCTION_URL";
    runtime = {
      ...env,
      APP_ENV: env.APP_ENV ?? "production",
      [key]: env[key] ?? `https://${read(env, hostKey, z.string().regex(/^[a-z0-9.-]+$/i))}`,
    };
  }
  const settings = endpoint(service, runtime);
  function destination(target: "app" | "docs") {
    if (
      settings.preview ||
      (hosted && env[target === "app" ? "APP_URL" : "DOCS_URL"] === undefined)
    )
      return null;
    return serviceOrigin(env, target, settings.local);
  }
  const workspace = destination("app");
  const guides = service === "web" ? destination("docs") : null;
  if (
    workspace === settings.origin ||
    guides === settings.origin ||
    (guides && guides === workspace)
  )
    throw Error("Set separate WEB_URL, APP_URL and DOCS_URL.");
  return { settings, workspace, guides };
}

export type HttpConfig = ReturnType<typeof endpoint>;
