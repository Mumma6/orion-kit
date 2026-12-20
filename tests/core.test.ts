import test from "node:test";
import assert from "node:assert/strict";
import { config, localDatabase } from "@workspace/config/server";
import { input, statuses } from "../apps/app/src/tasks/model.js";
import { plans } from "@workspace/payment/plans";
import { preferences } from "@workspace/auth";
test("original plans, four statuses and input limits", () => {
  assert.deepEqual(
    Object.values(plans).map((p) => p.limit),
    [10, Infinity, Infinity],
  );
  assert.deepEqual(statuses.options, ["todo", "in-progress", "completed", "cancelled"]);
  for (const status of statuses.options)
    input.parse({ title: "x".repeat(255), description: "a".repeat(1000), status });
  for (const body of [
    { title: " " },
    { title: "x".repeat(256) },
    { title: "x", description: "a".repeat(1001) },
    { title: "x", userId: "other" },
    { title: "x", completedAt: "yesterday" },
  ])
    assert.equal(input.safeParse(body).success, false);
});
test("user preferences cannot change entitlements", () => {
  const profile = { name: "Indigo", theme: "dark", timezone: "UTC" };
  preferences.parse(profile);
  for (const field of ["plan", "stripeCustomerId", "subscription_id", "userId"])
    assert.throws(() => preferences.parse({ ...profile, [field]: "pro" }));
});
test("test utilities reject remote, ambiguous and local app targets", () => {
  for (const url of [
    "postgres://u@example.org/orion_test",
    "postgres://u@localhost/orion_local",
    "postgres://u@localhost/orion_test?host=example.org",
    "postgres://u@localhost/orion_test#foo",
    "",
  ])
    assert.throws(() => localDatabase(url, true));
});
test("integration and hosted environment checks", () => {
  const env = {
    APP_ENV: "preview",
    APP_URL: "https://preview.example.org",
    AUTH_SECRET: "s".repeat(48),
    DATABASE_URL: "postgres://u@preview.example.org/app",
  };
  assert.equal(config(env).mail, "disabled");
  for (const [key, value] of Object.entries({
    APP_URL: "http://preview.example.org",
    MAIL_MODE: "capture",
    AUTH_SECRET: "",
    AXIOM_TOKEN: "a",
    STRIPE_ENABLED: "true",
    POSTHOG_HOST: "https://us.i.posthog.com",
  }))
    assert.throws(() => config({ ...env, [key]: value }));
  assert.throws(() => config({ ...env, MAIL_MODE: "resend" }), /RESEND_API_KEY/);
});

test("invalid Stripe prices and missing or insecure URLs fail without leaking keys", () => {
  const env = {
    APP_ENV: "production",
    APP_URL: "https://app.example.org",
    AUTH_SECRET: "s".repeat(48),
    DATABASE_URL: "postgres://u@example.org/app",
    STRIPE_ENABLED: "true",
    STRIPE_SECRET_KEY: "sk_live_fixture",
    STRIPE_WEBHOOK_SECRET: "whsec_fixture",
    STRIPE_PRICE_PRO: "price_a",
    STRIPE_PRICE_ENTERPRISE: "price_b",
  };
  assert.ok(config(env).stripe);
  assert.throws(() => config({ ...env, STRIPE_PRICE_ENTERPRISE: "price_a" }), /distinct/);
  assert.throws(() => config({ ...env, APP_URL: "https://app.example.org/open" }), /APP_URL/);
  assert.throws(
    () => config({ ...env, STRIPE_SECRET_KEY: "sk_test_fixture" }),
    /STRIPE_SECRET_KEY/,
  );
});
