import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

function build(target: string, environment: string) {
  return spawnSync(process.execPath, ["--import", "tsx", "scripts/preview.ts", target], {
    encoding: "utf8",
    env: {
      PATH: process.env.PATH,
      VERCEL: "1",
      VERCEL_ENV: environment,
      AUTH_SECRET: "private-preview-sentinel",
    },
  });
}

test("legacy roots render navigable public previews only and reject production", () => {
  const denied = build("web", "production");
  assert.notEqual(denied.status, 0);
  assert.match(denied.stderr, /configured Node service/);
  for (const target of ["web", "app", "api", "docs"]) {
    const root = join("apps", target);
    const config = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));
    assert.equal(config.buildCommand, `cd ../.. && npm run build:preview -- ${target}`);
    assert.equal(config.cleanUrls, true);
    const result = build(target, "preview");
    assert.equal(result.status, 0, result.stderr);
    const dir = join(root, config.outputDirectory);
    for (const { destination } of config.redirects)
      assert.ok(existsSync(join(dir, `${destination}.html`)), destination);
    const pages = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((p) =>
      p.endsWith(".html"),
    );
    assert.ok(pages.includes("docs/migration.html") && pages.includes("index.html"));
    for (const file of pages) {
      const html = readFileSync(join(dir, file), "utf8");
      assert.match(html, /Public preview/);
      assert.doesNotMatch(html, /private-preview-sentinel|<form|href="\/(login|signup|dashboard)/);
      for (const [, path] of html.matchAll(/(?:href|src)="(\/[^"#?]+)/g)) {
        const asset = join(dir, path ?? "");
        assert.ok(existsSync(asset) || existsSync(`${asset}.html`), `${file} links to ${path}`);
      }
    }
  }
});
