import { z } from "zod";

export function origin(value: string, local: boolean) {
  const url = URL.parse(value);
  if (
    !url ||
    value !== url.origin ||
    (local
      ? url.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
      : url.protocol !== "https:" || ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
  )
    throw new Error("Use an exact HTTPS origin or loopback HTTP in development.");
  return value;
}
export function localMode(env: NodeJS.ProcessEnv = process.env) {
  return (
    !env.VERCEL_ENV &&
    (env.APP_ENV === "test" ||
      env.APP_ENV === "local" ||
      (!env.APP_ENV && env.NODE_ENV !== "production"))
  );
}
export function preview(env: NodeJS.ProcessEnv = process.env) {
  return env.VERCEL_ENV === "preview" || (!localMode(env) && !env.API_URL);
}
export function apiOrigin(env: NodeJS.ProcessEnv = process.env) {
  const local = localMode(env);
  const url = env.API_URL ?? (local ? "http://127.0.0.1:3002" : undefined);
  return origin(z.string().parse(url), local);
}
export function publicLinks(env: NodeJS.ProcessEnv = process.env) {
  const local = localMode(env);
  const address = (value: string | undefined, port: number) => {
    if (env.VERCEL_ENV === "preview") return null;
    if (value !== undefined) return origin(value, local);
    return local ? `http://127.0.0.1:${port}` : null;
  };
  return { app: address(env.APP_URL, 3001), docs: address(env.DOCS_URL, 3004) };
}

export function captureInbox(env: NodeJS.ProcessEnv = process.env) {
  return localMode(env) && (env.MAIL_MODE ?? "capture") === "capture";
}
