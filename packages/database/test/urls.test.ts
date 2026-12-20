import { expect, test } from "vitest";
import { localUrl } from "../src/client";
import { migrationTarget } from "../src/urls";

test("local commands cannot use a different database, remote host or connection parameter", () => {
  const valid = "postgresql://test@127.0.0.1:54329/orion_test";
  expect(localUrl(valid, "test")).toBe(valid);
  expect(() => localUrl(valid, "local")).toThrow();
  for (const target of [
    undefined,
    "",
    valid + "?host=example.org",
    valid + "#ignored",
    "postgres://user@remote.example.org/orion_test",
    "postgres://user@localhost/orion_local",
    "postgres://localhost/orion_test",
  ])
    expect(() => localUrl(target, "test")).toThrow();
});

test("hosted migrations require a dedicated direct TLS endpoint and an explicit environment", () => {
  const direct = "postgresql://role@db.example.org/orion?sslmode=require&channel_binding=require";
  const config = { APP_ENV: "production", DATABASE_MIGRATION_URL: direct };
  expect(migrationTarget(config)).toBe(direct);
  expect(() => migrationTarget({ DATABASE_MIGRATION_URL: direct })).toThrow();
  expect(() => migrationTarget({ ...config, VERCEL_ENV: "preview" })).toThrow();
  expect(() => migrationTarget({ APP_ENV: "production", DATABASE_URL: direct })).toThrow();
  for (const candidate of [
    direct.replace("db.", "db-pooler."),
    direct.replace("sslmode=require", "sslmode=disable"),
    direct + "&sslmode=disable",
    direct + "&host=localhost",
    direct.replace("db.example.org", "localhost"),
  ]) {
    expect(() => migrationTarget({ ...config, DATABASE_MIGRATION_URL: candidate })).toThrow(
      /DATABASE_MIGRATION_URL/,
    );
  }
});
