export function isLoopback(url: string) {
  return ["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname);
}

export function localUrl(url: string | undefined, target: "test" | "local") {
  const parsed = url && URL.parse(url);
  if (
    !parsed ||
    !["postgres:", "postgresql:"].includes(parsed.protocol) ||
    !parsed.username ||
    !isLoopback(url) ||
    parsed.pathname !== "/orion_" + target ||
    parsed.search ||
    parsed.hash
  ) {
    throw Error(`Use a loopback PostgreSQL URL for orion_${target} without query parameters.`);
  }
  return url;
}

// Hosted migrations require a separate direct connection. Never reinterpret
// the pooled runtime URL as permission to change a hosted schema.
export function hostedMigrationUrl(url: string | undefined) {
  const parsed = url && URL.parse(url);
  if (
    !parsed ||
    !["postgresql:", "postgres:"].includes(parsed.protocol) ||
    !parsed.hostname ||
    isLoopback(url) ||
    parsed.hostname.includes("-pooler.") ||
    !parsed.username ||
    parsed.pathname.length < 2 ||
    parsed.hash ||
    parsed.searchParams.getAll("sslmode").length !== 1 ||
    [...parsed.searchParams].some(
      ([key, value]) =>
        !(key === "sslmode" && (value === "require" || value === "verify-full")) &&
        !(key === "channel_binding" && value === "require"),
    )
  )
    throw Error("Use a direct DATABASE_MIGRATION_URL with TLS verification.");
  return url;
}

export function migrationTarget(env: NodeJS.ProcessEnv) {
  if (env.VERCEL_ENV === "preview") throw Error("Never migrate from a pull request preview.");
  if (env.APP_ENV === "staging" || env.APP_ENV === "production")
    return hostedMigrationUrl(env.DATABASE_MIGRATION_URL);
  return localUrl(env.DATABASE_URL, "local");
}
