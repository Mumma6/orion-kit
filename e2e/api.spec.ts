import { test, expect, request, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { inbox, viewer } from "@workspace/contracts/account";
import { taskSchema, taskPage } from "@workspace/contracts/tasks";

const api = "http://127.0.0.1:3002/api";
const origin = "http://127.0.0.1:3001";
const password = "synthetic local account";
async function register(client: APIRequestContext) {
  const email = randomUUID() + "@example.org";
  const signup = await client.post(api + "/auth/sign-up", {
    data: { name: "Alice", email, password },
  });
  expect(signup.status()).toBe(200);
  const messages = inbox.parse(await (await client.get(api + "/auth/inbox")).json());
  const link = messages.find((item) => item.recipient === email)?.link;
  if (!link) throw Error("Missing local verification message");
  const token = new URL(link).searchParams.get("token");
  const verification = await client.post(api + "/auth/verify", { data: { token } });
  expect(verification.status()).toBe(200);
  const login = await client.post(api + "/auth/sign-in", { data: { email, password } });
  expect(await login.json()).toEqual({ ok: true });
  expect(login.headers()["set-cookie"]).toMatch(/httponly/i);
  const profile = await client.get(api + "/account");
  expect(profile.headers()["cache-control"]).toContain("no-store");
  return viewer.parse(await profile.json());
}

test("email configuration exposes only its public status through both origins", async ({
  request,
}) => {
  for (const host of [api, origin + "/api"]) {
    const response = await request.get(host + "/auth/delivery");
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.json()).toEqual({ delivery: "configured" });
  }
});

test("the independent API scopes every write and read to the verified account", async () => {
  const client = () => request.newContext({ extraHTTPHeaders: { origin } });
  const first = await client();
  const second = await client();
  try {
    expect((await first.get(api + "/tasks")).status()).toBe(401);
    const actor = await register(first);
    const other = await register(second);
    const headers = { "x-orion-actor": actor.id };
    const data = { title: "Plan release", description: "QA", due: null, status: "todo" };
    const account = api + "/account";
    const name = "A".repeat(155);
    const profile = { name, timezone: "UTC", theme: "system", defaultStatus: "todo" };
    expect(
      viewer.parse(await (await first.patch(account, { headers, data: profile })).json()).name,
    ).toBe(name);
    const tasks = api + "/tasks";
    const rejected = await first.post(tasks, {
      headers: { ...headers, origin: "https://example.org" },
      data,
    });
    expect(rejected.status()).toBe(403);
    expect(
      (await first.post(tasks, { headers, data: { ...data, userId: other.id } })).status(),
    ).toBe(400);
    expect((await first.post(tasks, { data })).status()).toBe(409);
    const created = await first.post(tasks, { headers, data });
    expect(created.status()).toBe(201);
    const task = taskSchema.parse(await created.json());
    expect(task.title).toBe(data.title);
    const path = tasks + "/" + String(task.id);
    expect((await second.delete(path, { headers })).status()).toBe(409);
    const ownHeaders = { "x-orion-actor": other.id };
    expect(
      (
        await second.patch(path, {
          headers: ownHeaders,
          data: { ...data, revision: task.revision },
        })
      ).status(),
    ).toBe(404);
    expect((await second.delete(path, { headers: ownHeaders })).status()).toBe(404);
    const list = taskPage.parse(await (await second.get(tasks)).json());
    expect(list.total).toBe(0);
    expect((await first.patch(path, { headers, data: { status: "cancelled" } })).status()).toBe(
      200,
    );
    expect(
      (await first.patch(path, { headers, data: { ...data, revision: task.revision } })).status(),
    ).toBe(409);
    const page = taskPage.parse(await (await first.get(tasks + "?status=cancelled")).json());
    expect(page.counts.cancelled).toBe(1);
    expect((await first.delete(path, { headers })).status()).toBe(200);
    for (let n = 0; n < 11; n++) {
      const deletion = await first.delete(account, {
        headers,
        data: { password: "incorrect password" },
      });
      expect(deletion.status()).toBe(n === 10 ? 429 : 403);
    }
    expect(
      (await first.post(api + "/auth/sign-out", { headers: ownHeaders, data: {} })).status(),
    ).toBe(409);
    expect((await first.get(account)).status()).toBe(200);
    expect((await first.post(api + "/auth/sign-out", { headers, data: {} })).status()).toBe(200);
    expect((await first.get(tasks)).status()).toBe(401);
  } finally {
    await first.dispose();
    await second.dispose();
  }
});

test("soft navigation replaces a stale workspace even without storage events", async ({
  page,
  context,
}) => {
  const alice = await request.newContext({ extraHTTPHeaders: { origin } });
  const bob = await request.newContext({ extraHTTPHeaders: { origin } });
  try {
    const first = await register(alice);
    const second = await register(bob);
    await context.addCookies((await alice.storageState()).cookies);
    await page.goto("/dashboard");
    await expect(page.getByText(first.email, { exact: true })).toBeVisible();
    await context.addCookies((await bob.storageState()).cookies);
    await page.getByRole("link", { name: "Insights" }).click();
    await expect(page.getByRole("heading", { name: "Insights" })).toBeVisible();
    await expect(page.getByText(second.email, { exact: true })).toBeVisible();
    await expect(page.getByText(first.email, { exact: true })).toHaveCount(0);
  } finally {
    await alice.dispose();
    await bob.dispose();
  }
});

test("bookmarks from the original documentation reach current guides", async ({ page }) => {
  for (const [path, title] of [
    ["/getting-started/", "Start locally"],
    ["/architecture/overview/", "Architecture"],
    ["/docs/guide/stripe-payments/", "Accounts, email and billing"],
  ] as const) {
    await page.goto("http://127.0.0.1:3004" + path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  }
});

test("documentation search links to an indexed guide", async ({ page }) => {
  await page.goto("http://127.0.0.1:3004/docs/");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("input").fill("entitlement");
  await expect(dialog.getByRole("link").first()).toBeVisible();
  await dialog.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/docs\/[^/]+\//);
});
