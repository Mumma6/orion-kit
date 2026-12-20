import Fastify from "fastify";
import { httpOptions } from "@workspace/http";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { apiConfig, config } from "@workspace/config/server";
import { endpoint } from "@workspace/config/origins";
import { preview as workspacePreview } from "../apps/app/src/preview.js";
import { preview as apiPreview } from "../apps/api/src/preview.js";
import { web } from "../apps/web/src/service.js";
import { docs } from "../apps/docs/src/service.js";

test("the Turbo graph contains every service, only public package imports and no cycles", () => {
  assert.ok(!existsSync("src"));
  const graph = new Map<string, string[]>();
  for (const parent of ["apps", "packages"]) {
    for (const name of readdirSync(parent)) {
      const dir = join(parent, name);
      if (!existsSync(join(dir, "package.json"))) continue;
      const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
      if (manifest.name === "@workspace/typescript-config") continue;
      for (const command of ["build", "lint", "typecheck"])
        assert.ok(manifest.scripts[command], `${dir} ${command}`);
      const deps = Object.keys(manifest.dependencies);
      graph.set(
        manifest.name,
        deps.filter((d) => d.startsWith("@workspace/")),
      );
      const source = join(dir, "src");
      for (const file of readdirSync(source, { recursive: true, encoding: "utf8" })) {
        if (!/\.tsx?$/.test(file)) continue;
        const path = join(source, file);
        for (const [, spec] of readFileSync(path, "utf8").matchAll(
          /(?:from\s+|import\s*\(?\s*)["']([^"']+)["']/g,
        )) {
          assert.ok(spec);
          if (spec.startsWith(".")) {
            assert.ok(
              resolve(dirname(path), spec).startsWith(resolve(dir) + sep),
              `${path} leaves its workspace`,
            );
          } else if (!spec.startsWith("node:")) {
            const id = spec
              .split("/")
              .slice(0, spec.startsWith("@") ? 2 : 1)
              .join("/");
            assert.ok(deps.includes(id), `${path} must declare ${id}`);
            assert.ok(!["app", "web", "docs", "api", "studio"].includes(id), path);
          }
        }
      }
    }
  }
  function visit(id: string, trail: string[]): string[] {
    assert.ok(!trail.includes(id), [...trail, id].join(" -> "));
    const children = graph.get(id);
    assert.ok(children, id);
    return [id, ...children.flatMap((child) => visit(child, [...trail, id]))];
  }
  for (const id of graph.keys()) visit(id, []);
  for (const id of ["web", "app", "api", "docs", "studio"]) assert.ok(graph.has(id));
  for (const id of ["web", "docs"])
    assert.ok(
      visit(id, []).every((dep) => !/^@workspace\/(auth|database|email|payment|jobs)$/.test(dep)),
    );
});
test("public services use separate origins and never require application credentials", async (t) => {
  const env = {
    APP_ENV: "production",
    WEB_URL: "https://site.example.org",
    APP_URL: "https://app.example.org",
    DOCS_URL: "https://guides.example.org",
  };
  const site = web(Fastify(httpOptions), env).app;
  const guides = docs(Fastify(httpOptions), env).app;
  t.after(async () => {
    await site.close();
    await guides.close();
  });
  assert.equal((await site.inject("/signup")).headers.location, `${env.APP_URL}/signup`);
  assert.equal(
    (await site.inject("/docs/architecture")).headers.location,
    `${env.DOCS_URL}/docs/architecture`,
  );
  assert.equal((await guides.inject("/docs/architecture")).statusCode, 200);
  assert.equal(
    (await site.inject("/dashboard/tasks?page=2")).headers.location,
    `${env.APP_URL}/dashboard/tasks?page=2`,
  );
  assert.throws(
    () => web(Fastify(httpOptions), { ...env, APP_URL: "https://app.example.org/path" }),
    /APP_URL/,
  );
  const api = {
    APP_ENV: "production",
    API_URL: "https://api.example.org",
    DATABASE_URL: "postgres://role@db.example.org/orion",
  };
  assert.ok(apiConfig(api));
  assert.throws(
    () => apiConfig({ ...api, DATABASE_URL: `${api.DATABASE_URL}?sslmode=disable` }),
    /sslmode/,
  );
});
test("each PR service is read-only even with private settings present", async (t) => {
  const env = {
    VERCEL_ENV: "preview",
    VERCEL_URL: "pr.example.org",
    APP_ENV: "production",
    AUTH_SECRET: "private-preview-sentinel",
    DATABASE_URL: "postgres://role@db.example.org/app",
  };
  assert.throws(() => config(env), /Read-only/);
  assert.throws(() => apiConfig(env), /Read-only/);
  const workspace = workspacePreview(Fastify(httpOptions), endpoint("app", env));
  const api = apiPreview(Fastify(httpOptions), endpoint("api", env));
  const site = web(Fastify(httpOptions), env).app;
  const guide = docs(Fastify(httpOptions), env).app;
  for (const [app, path] of [
    [workspace, "/"],
    [api, "/"],
    [site, "/"],
    [guide, "/docs"],
  ] as const) {
    t.after(() => app.close());
    const response = await app.inject(path);
    assert.equal(response.statusCode, 200);
    assert.match(response.body, /preview/i);
    assert.doesNotMatch(response.body, /private-preview-sentinel|<form/);
  }
  for (const instance of [workspace, api])
    assert.equal((await instance.inject("/health")).statusCode, 503);
  assert.equal(
    (await api.inject({ method: "POST", url: "/webhooks/stripe", payload: {} })).statusCode,
    503,
  );
  assert.equal((await workspace.inject("/mail")).statusCode, 404);
});

test("every deployment root has a discoverable Fastify entry and its own filtered build", () => {
  for (const name of ["web", "app", "api", "docs"]) {
    const root = join("apps", name);
    const target = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));
    assert.equal(target.framework, "fastify");
    assert.ok(target.installCommand.endsWith(`--filter=${name}`));
    const entry = readFileSync(join(root, "index.mjs"), "utf8");
    assert.match(entry, /import Fastify from "fastify"/);
    assert.match(entry, /await app\.listen\(/);
  }
  assert.equal(existsSync("apps/studio/vercel.json"), false);
});

test("Vercel production can serve the public site and guides with system variables alone", async (t) => {
  const env = {
    VERCEL_ENV: "production",
    VERCEL_PROJECT_PRODUCTION_URL: "site.example.org",
    VERCEL_URL: "build.example.org",
  };
  const site = web(Fastify(httpOptions), env);
  t.after(() => site.app.close());
  assert.equal(site.settings.origin, "https://site.example.org");
  assert.equal(site.settings.mode, "production");
  const home = await site.app.inject({ url: "/", headers: { host: "untrusted.example.org" } });
  assert.equal(home.statusCode, 200);
  assert.match(home.body, /Setup guide/);
  assert.doesNotMatch(home.body, /href="\/(login|signup)"|Public preview|untrusted\.example/);
  for (const asset of [
    "/style.css",
    "/client.js",
    "/mark.svg",
    "/inter.woff2",
    "/space-grotesk.woff2",
  ])
    assert.equal((await site.app.inject(asset)).statusCode, 200, asset);
  assert.equal((await site.app.inject("/health")).statusCode, 200);
  assert.equal(
    (await site.app.inject("/reset?token=do-not-forward")).headers.location,
    "/#quickstart",
  );
  assert.match(
    (await site.app.inject("/docs?token=do-not-forward")).headers.location ?? "",
    /^https:\/\/[^?]+#start-locally$/,
  );

  const guide = docs(Fastify(httpOptions), {
    VERCEL_ENV: "production",
    VERCEL_URL: "docs.example.org",
  });
  t.after(() => guide.app.close());
  assert.equal(guide.settings.origin, "https://docs.example.org");
  const start = await guide.app.inject("/docs");
  assert.equal(start.statusCode, 200);
  assert.doesNotMatch(start.body, /href="\/(login|signup)"|Public preview/);
  assert.equal((await guide.app.inject("/login")).headers.location, "/docs");
  assert.throws(() => config(env), /APP_ENV/);
  assert.throws(() => apiConfig(env), /APP_ENV/);
});

test("hosted public routing honors configured links and rejects invalid settings", async (t) => {
  const env = {
    VERCEL_ENV: "production",
    VERCEL_URL: "deploy.example.org",
    WEB_URL: "https://custom.example.org",
    DOCS_URL: "https://docs.example.org",
  };
  const { app, settings } = web(Fastify(httpOptions), env);
  t.after(() => app.close());
  assert.equal(settings.origin, env.WEB_URL);
  assert.equal(
    (await app.inject("/docs/architecture")).headers.location,
    env.DOCS_URL + "/docs/architecture",
  );
  assert.doesNotMatch((await app.inject("/")).body, /href="\/signup"/);
  for (const [key, value] of Object.entries({
    APP_ENV: "local",
    WEB_URL: "http://localhost",
    DOCS_URL: "",
    APP_URL: env.WEB_URL,
    AXIOM_TOKEN: "short",
  })) {
    assert.throws(() => web(Fastify(httpOptions), { ...env, [key]: value }), new RegExp(key));
  }
  assert.throws(
    () => web(Fastify(httpOptions), { ...env, AXIOM_TOKEN: "incomplete" }),
    /AXIOM_DATASET/,
  );
  assert.throws(() => web(Fastify(httpOptions), { APP_ENV: "production" }), /WEB_URL/);
});
