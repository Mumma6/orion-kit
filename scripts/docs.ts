import { readdirSync, readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { guides } from "../apps/docs/src/guides.js";
import Fastify from "fastify";
const app = Fastify();
guides(app);
const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const files = readdirSync("apps/docs/content").filter((f) => f.endsWith(".md"));
assert.ok(files.length >= 6);
for (const file of ["README.md", "AGENTS.md", ...files.map((f) => `apps/docs/content/${f}`)]) {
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
  for (const match of content.matchAll(
    /(?:^|\x60)pnpm (?:run )?(?:--filter ([\w-]+) )?([\w:-]+)/gm,
  )) {
    const [, workspace, task = ""] = match;
    const owner = workspace
      ? JSON.parse(readFileSync(`apps/${workspace}/package.json`, "utf8"))
      : manifest;
    if (task === "deploy" && workspace) assert.ok(owner.files.includes("dist"));
    else if (!["10", "install", "exec"].includes(task))
      assert.ok(Object.hasOwn(owner.scripts, task), `${file} references ${task}`);
  }
  if (file.startsWith("apps/docs/content/")) {
    const slug = file.slice("apps/docs/content/".length, -3);
    const result = await app.inject(slug === "start" ? "/docs" : `/docs/${slug}`);
    assert.equal(result.statusCode, 200);
    assert.ok(result.body.includes("<h1>"));
  }
}
await app.close();
console.log("Verified README, agent commands and", files.length, "rendered guides.");
