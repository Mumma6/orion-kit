import { describe, expect, it } from "vitest";
import { captureInbox, apiOrigin, publicLinks, preview } from "../src/public";
import { deliveryStatus, serverConfig, telemetry, workerConfig } from "../src/server";
const hosted = {
  APP_ENV: "production",
  VERCEL_ENV: "production",
  DATABASE_URL: "postgresql://test@example.org/database?sslmode=require",
  APP_URL: "https://app.example.org",
  API_URL: "https://api.example.org",
  AUTH_SECRET: "synthetic-secret-".repeat(3),
};
describe("environment boundaries", () => {
  it("isolates anonymous deployments from every provider", () => {
    const env = { ...hosted, VERCEL_ENV: "preview", AXIOM_TOKEN: "synthetic" };
    expect(preview(env)).toBe(true);
    expect(publicLinks(env)).toEqual({ app: null, docs: null });
    expect(telemetry(env)).toEqual({});
    expect(() => serverConfig(env)).toThrow();
    expect(() => workerConfig(env)).toThrow();
    expect(publicLinks({ NODE_ENV: "production" })).toEqual({ app: null, docs: null });
  });
  it("accepts a separate secure API and dashboard", () => {
    const settings = serverConfig(hosted);
    expect(settings.origin).toBe(hosted.APP_URL);
    expect(settings.mail.mode).toBe("disabled");
    expect(apiOrigin(hosted)).toBe(hosted.API_URL);
    expect(settings.stripe).toBeUndefined();
  });
  it.each([
    "http://example.org",
    "https://user@example.org",
    "https://app.example.org/",
    "https://app.example.org?x",
    "https://127.0.0.1",
  ])("rejects invalid hosted origin %s", (APP_URL) => {
    expect(() => serverConfig({ ...hosted, APP_URL })).toThrow();
  });
  it.each([
    { APP_ENV: "test" },
    { MAIL_MODE: "capture" },
    { STRIPE_ENABLED: "true" },
    { DATABASE_URL: "postgres://host/orion" },
    { DATABASE_URL: hosted.DATABASE_URL + "&host=localhost" },
    { DATABASE_URL: hosted.DATABASE_URL + "&sslmode=require" },
    { AUTH_SECRET: "guess" },
  ])("rejects incomplete or mixed environments", (change) => {
    expect(() => serverConfig({ ...hosted, ...change })).toThrow();
  });
  it("validates provider pairs and hides credential values in errors", () => {
    expect(() => telemetry({ AXIOM_TOKEN: "a-private-value" })).toThrow(/AXIOM_DATASET/);
    expect(() =>
      telemetry({ POSTHOG_KEY: "a-private-value", POSTHOG_HOST: "https://example.org" }),
    ).toThrow(/POSTHOG_HOST/);
    expect(() =>
      serverConfig({ ...hosted, MAIL_MODE: "resend", TRIGGER_PROJECT_ID: "example" }),
    ).toThrow(/TRIGGER_SECRET_KEY/);
  });
});

it("separates worker delivery credentials from producer configuration", () => {
  const env = {
    ...hosted,
    MAIL_MODE: "resend",
    MAIL_FROM: "support@example.org",
    RESEND_API_KEY: "re_example123",
    TRIGGER_SECRET_KEY: "worker",
  };
  expect(workerConfig(env).mail.from).toBe(env.MAIL_FROM);
  expect(() => serverConfig(env)).toThrow(/TRIGGER_PROJECT_ID/);
});

it("only advertises local inbox for capture mode", () => {
  expect(captureInbox({ APP_ENV: "local" })).toBe(true);
  expect(captureInbox({ APP_ENV: "local", MAIL_MODE: "resend" })).toBe(false);
  expect(captureInbox({ ...hosted, MAIL_MODE: "capture" })).toBe(false);
});

it("disables just the misconfigured sink and identifies it without its token", () => {
  const failures: string[] = [];
  const config = telemetry(
    {
      AXIOM_TOKEN: "a-private-value",
      POSTHOG_KEY: "synthetic",
      POSTHOG_HOST: "https://eu.i.posthog.com",
    },
    (sink) => failures.push(sink),
  );
  expect(failures).toEqual(["axiom"]);
  expect(config.posthog?.key).toBe("synthetic");
  expect(config.axiom).toBeUndefined();
});

it("isolates optional services during requests while keeping deployment checks strict", () => {
  const reports: string[] = [];
  const env = {
    ...hosted,
    STRIPE_ENABLED: "true",
    STRIPE_SECRET_KEY: "sk_test_never_live",
    MAIL_MODE: "resend",
    TRIGGER_PROJECT_ID: "project",
  };
  expect(() => serverConfig(env)).toThrow();
  const settings = serverConfig(env, (service) => reports.push(service));
  expect(settings.origin).toBe(hosted.APP_URL);
  expect(settings.mail).toEqual({ mode: "disabled" });
  expect(settings.stripe).toBeUndefined();
  expect(reports.sort()).toEqual(["mail", "stripe"]);
  expect(() => serverConfig({ ...env, AUTH_SECRET: "" }, () => {})).toThrow(/AUTH_SECRET/);
  expect(() => serverConfig({ ...env, VERCEL_ENV: "preview" }, () => {})).toThrow();
});

it("keeps configured email working when an unrelated billing setting is invalid", () => {
  const env = {
    ...hosted,
    STRIPE_ENABLED: "true",
    MAIL_MODE: "resend",
    MAIL_FROM: "sender@example.org",
    RESEND_API_KEY: "re_synthetic",
  };
  const reports: string[] = [];
  expect(serverConfig(env, (name) => reports.push(name)).mail.mode).toBe("resend");
  expect(reports).toEqual(["stripe"]);
});

it("distinguishes a restricted sender without exposing credentials or blocking local capture", () => {
  const env = {
    ...hosted,
    MAIL_MODE: "resend",
    MAIL_FROM: "sender@RESEND.dev",
    RESEND_API_KEY: "re_synthetic",
  };
  expect(deliveryStatus(serverConfig(env).mail)).toBe("restricted");
  expect(deliveryStatus(serverConfig({ ...env, MAIL_FROM: "sender@myresend.dev" }).mail)).toBe(
    "configured",
  );
  expect(deliveryStatus({ mode: "capture" })).toBe("configured");
  expect(deliveryStatus({ mode: "disabled" })).toBe("disabled");
});
