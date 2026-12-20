import { z } from "zod";
import { origin } from "./public";

function required(
  env: NodeJS.ProcessEnv,
  key: string,
  schema: z.ZodType<string> = z.string().min(1),
) {
  const result = schema.safeParse(env[key]);
  if (!result.success) throw Error(`Check ${key} in the server environment.`);
  return result.data;
}
function resendCredentials(env: NodeJS.ProcessEnv) {
  return {
    key: required(env, "RESEND_API_KEY", z.string().startsWith("re_").min(10)),
    from: required(env, "MAIL_FROM", z.email()),
  };
}
function mail(env: NodeJS.ProcessEnv, local: boolean) {
  const mode = env.MAIL_MODE ?? (local ? "capture" : "disabled");
  if (mode === "capture" && local) return { mode } as const;
  if (mode === "disabled") return { mode } as const;
  if (mode !== "resend") throw Error("Check MAIL_MODE. Capture is local only.");
  const background = Boolean(env.TRIGGER_SECRET_KEY || env.TRIGGER_PROJECT_ID);
  if (background) {
    required(env, "TRIGGER_SECRET_KEY");
    required(env, "TRIGGER_PROJECT_ID");
  }
  return {
    mode,
    ...resendCredentials(env),
    background,
  } as const;
}
function stripe(env: NodeJS.ProcessEnv, production: boolean) {
  if (env.STRIPE_ENABLED === undefined || env.STRIPE_ENABLED === "false") return;
  if (env.STRIPE_ENABLED !== "true") throw Error("Check STRIPE_ENABLED.");
  const price = z.string().regex(/^price_\w+$/);
  const options = {
    key: required(
      env,
      "STRIPE_SECRET_KEY",
      z
        .string()
        .startsWith(production ? "sk_live_" : "sk_test_")
        .min(12),
    ),
    webhook: required(env, "STRIPE_WEBHOOK_SECRET", z.string().startsWith("whsec_").min(12)),
    pro: required(env, "STRIPE_PRICE_PRO", price),
    enterprise: required(env, "STRIPE_PRICE_ENTERPRISE", price),
  };
  if (options.pro === options.enterprise) throw Error("Configure distinct Stripe prices.");
  return options;
}
function runtime(env: NodeJS.ProcessEnv) {
  if (env.VERCEL_ENV === "preview") throw Error("PR previews have no database.");
  const mode = z.enum(["local", "test", "staging", "production"]).parse(env.APP_ENV);
  if (env.VERCEL_ENV === "production" && mode !== "production")
    throw Error("Require APP_ENV=production on production hosts.");
  const local = mode === "local" || mode === "test";
  const database = required(env, "DATABASE_URL", z.url().regex(/^postgres(ql)?:\/\//));
  const url = new URL(database);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    local !== loopback ||
    (local && (url.pathname !== "/orion_" + mode || url.search || url.hash || !url.username))
  )
    throw Error("Check the database target for APP_ENV.");
  if (
    !local &&
    (!url.hostname ||
      !url.username ||
      url.pathname.length < 2 ||
      url.hash ||
      url.searchParams.getAll("sslmode").length !== 1 ||
      [...url.searchParams].some(
        ([key, value]) =>
          !(key === "sslmode" && ["require", "verify-full"].includes(value)) &&
          !(key === "channel_binding" && value === "require") &&
          key !== "application_name",
      ))
  )
    throw Error("Check Neon TLS options.");
  return { database, local, mode };
}
export function workerConfig(env: NodeJS.ProcessEnv = process.env) {
  const { database } = runtime(env);
  if (env.MAIL_MODE !== "resend") throw Error("Configure Resend for the worker.");
  return { database, mail: resendCredentials(env) };
}
type Service = "mail" | "stripe" | "axiom" | "posthog";

// Setup and worker commands stay strict. The API can isolate a broken optional
// integration by providing a reporter that records only the service name.
function optionalService<T, S extends Service>(
  service: S,
  parse: () => T,
  report: ((service: S) => void) | undefined,
) {
  try {
    return parse();
  } catch (error) {
    if (!report) throw error;
    report(service);
  }
}

export function serverConfig(
  env: NodeJS.ProcessEnv = process.env,
  report?: (service: "mail" | "stripe") => void,
) {
  const { database, local, mode } = runtime(env);
  const app = origin(env.APP_URL ?? (local ? "http://127.0.0.1:3001" : ""), local);
  return {
    database,
    origin: app,
    local,
    secret: required(env, "AUTH_SECRET", z.string().min(32)),
    mail:
      optionalService("mail", () => mail(env, local), report) ?? ({ mode: "disabled" } as const),
    stripe: optionalService("stripe", () => stripe(env, mode === "production"), report),
  };
}
export type ServerConfig = ReturnType<typeof serverConfig>;

export function deliveryStatus(mail: ServerConfig["mail"]) {
  if (mail.mode === "disabled") return "disabled";
  if (mail.mode === "resend" && mail.from.toLowerCase().endsWith("@resend.dev"))
    return "restricted";
  return "configured";
}

type Sink = "axiom" | "posthog";
export function telemetry(env: NodeJS.ProcessEnv = process.env, report?: (sink: Sink) => void) {
  if (env.VERCEL_ENV === "preview") return {};
  return {
    axiom: optionalService(
      "axiom",
      () => {
        if (!env.AXIOM_TOKEN && !env.AXIOM_DATASET) return;
        return {
          token: required(env, "AXIOM_TOKEN", z.string().min(8)),
          dataset: required(env, "AXIOM_DATASET", z.string().regex(/^[\w-]+$/)),
        };
      },
      report,
    ),
    posthog: optionalService(
      "posthog",
      () => {
        if (!env.POSTHOG_KEY && !env.POSTHOG_HOST) return;
        return {
          key: required(env, "POSTHOG_KEY", z.string().min(8)),
          host: required(
            env,
            "POSTHOG_HOST",
            z.enum(["https://us.i.posthog.com", "https://eu.i.posthog.com"]),
          ),
        };
      },
      report,
    ),
  };
}
