import { readdirSync, readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { guides } from "../src/ui/docs.js";
import Fastify from "fastify";
const app = Fastify();
guides(app);
const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const files = readdirSync("docs").filter((f) => f.endsWith(".md"));
assert.ok(files.length >= 6);
for (const file of ["README.md", "AGENTS.md", ...files.map((f) => `docs/${f}`)]) {
  const content = readFileSync(file, "utf8");
  for (const match of content.matchAll(/\]\(([^)#]+)\)/g)) {
    const path = match[1] ?? "";
    if (path.startsWith("https:")) {
      new URL(path);
      continue;
    }
    if (path === "/") continue;
    if (path.startsWith("/docs")) assert.equal((await app.inject(path)).statusCode, 200, path);
    else assert.ok(existsSync(path), path);
  }
  for (const match of content.matchAll(/(?:^|\x60)pnpm ([\w:-]+)/gm)) {
    const task = match[1] ?? "";
    if (!["10", "install", "exec"].includes(task))
      assert.ok(Object.hasOwn(manifest.scripts, task), task);
  }
  if (file.startsWith("docs/")) {
    const slug = file.slice(5, -3);
    const result = await app.inject(slug === "start" ? "/docs" : `/docs/${slug}`);
    assert.equal(result.statusCode, 200);
    assert.ok(result.body.includes("<h1>"));
  }
}
await app.close();
console.log("Verified README, agent commands and", files.length, "rendered guides.");
