import { randomUUID } from "node:crypto";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { brand } from "@workspace/config/brand";
const password = "example long password";
const account = () => `${randomUUID()}@example.org`;

async function review(page: Page, info: TestInfo, step: string) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (process.env.SHOTS)
    await page.screenshot({
      path: `${process.env.SHOTS}/${step}-${info.project.name}.png`,
      fullPage: true,
    });
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    step,
  ).toEqual([]);
}
async function signIn(page: Page, email: string, pass = password) {
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(pass);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: /Hello/ })).toBeVisible();
}
async function emailLink(page: Page, email: string, subject: string) {
  await page.getByRole("link", { name: /Open local inbox/ }).click();
  await page
    .locator("section")
    .filter({ hasText: email })
    .getByRole("link", { name: subject })
    .first()
    .click();
}
async function register(page: Page, email: string) {
  await page.getByLabel("Name", { exact: true }).fill("Alex");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /Create account/ }).click();
  await emailLink(page, email, "Verify your email");
  await page.getByRole("button", { name: "Verify your email" }).click();
  await expect(page.getByRole("status")).toContainText("Email verified");
  await signIn(page, email);
}
async function create(page: Page, title: string) {
  await page.getByRole("button", { name: "New task" }).click();
  await page.getByRole("dialog").getByLabel("Title", { exact: true }).fill(title);
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: title })).toBeVisible();
}
test("landing through CRUD, settings, billing, recovery and account lifecycle", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.type());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(new URL(response.url()).pathname);
  });
  const email = account();
  await page.goto("http://127.0.0.1:3956/");
  await expect(page.locator(".logo").first()).toHaveText(brand.name);
  await review(page, info, "landing");
  console.log(
    "landing resources, decoded script bytes",
    await page.evaluate(() => {
      const resources = performance
        .getEntriesByType("resource")
        .filter((r): r is PerformanceResourceTiming => r instanceof PerformanceResourceTiming);
      return [
        resources.length,
        resources
          .filter((r) => r.initiatorType === "script")
          .reduce((n, r) => n + r.decodedBodySize, 0),
      ];
    }),
  );
  await page.getByRole("link", { name: "Create account" }).click();
  expect(new URL(page.url()).port).toBe("3955");
  await review(page, info, "signup");
  await register(page, email);
  await expect(page.getByText("No tasks yet")).toBeVisible();
  const open = page.getByRole("button", { name: "New task" });
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog").getByLabel("Title", { exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await create(page, "Plan the next release");
  await create(page, "Write a migration guide");
  await page.reload();
  await page.getByRole("button", { name: "Edit Plan the next release" }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Title", { exact: true })
    .fill("Verify database backups");
  await page
    .getByRole("dialog")
    .getByRole("combobox", { name: "Status" })
    .selectOption("completed");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Verify database backups", { exact: true })).toBeVisible();
  await page.reload();
  await review(page, info, "tasks");
  await page.getByRole("link", { name: "Completed 1" }).click();
  await expect(page.locator(".tasklist li")).toHaveCount(1);
  await page.getByRole("link", { name: "Overview" }).click();
  await expect(page.getByText("50% complete")).toBeVisible();
  await review(page, info, "dashboard");
  await page.getByRole("link", { name: "Settings" }).click();
  await review(page, info, "settings");
  await page.getByLabel("Display name").fill("Sam");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByRole("status")).toHaveText("Changes saved.");
  await page.reload();
  await expect(page.getByLabel("Display name")).toHaveValue("Sam");
  await page.getByRole("link", { name: "Billing", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Free", exact: true })).toBeVisible();
  await expect(page.getByText("Payments are disabled")).toBeVisible();
  await review(page, info, "billing");
  await page.goto("/dashboard/billing?returned=1");
  await expect(page.getByRole("heading", { name: "Free", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await page.getByRole("button", { name: "Delete Verify database backups" }).click();
  await page.getByRole("button", { name: "Delete task", exact: true }).click();
  await expect(page.getByText("Verify database backups", { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".tasklist li")).toHaveCount(1);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await emailLink(page, email, "Reset your password");
  const changed = `${password} changed`;
  await page.getByLabel("Password").fill(changed);
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(page.getByRole("status")).toContainText("Password updated");
  await signIn(page, email, changed);
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByLabel("Confirm your password").fill(changed);
  await page.getByRole("button", { name: "Permanently delete account" }).click();
  await expect(page.getByRole("status")).toHaveText("Account deleted.");
  expect(errors).toEqual([]);
});

test("one browser, two accounts and no stale reads or writes", async ({ page }) => {
  await page.goto("/signup");
  await register(page, account());
  await create(page, "Private draft");
  const proof = await page.locator("[data-workspace]").getAttribute("data-workspace");
  const edit = await page.locator('form[action*="/edit"]').getAttribute("action");
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("link", { name: "Create account" }).click();
  await register(page, account());
  await page.goBack();
  await expect(page.getByText("Private draft", { exact: true })).toHaveCount(0);
  await page.goto("/dashboard/tasks");
  await expect(page.getByText("No tasks yet")).toBeVisible();
  const origin = new URL(page.url()).origin;
  const stale = await page.request.post(edit ?? "", {
    headers: { Origin: origin, "X-Workspace": proof ?? "" },
    form: { title: "Overwritten", status: "todo" },
  });
  expect(stale.status()).toBe(401);
  const current = await page.locator("[data-workspace]").getAttribute("data-workspace");
  const blocked = await page.request.post(edit ?? "", {
    headers: { Origin: origin, "X-Workspace": current ?? "" },
    form: { title: "Overwritten", status: "todo" },
  });
  expect(blocked.status()).toBe(404);
  const foreign = await page.request.post("/dashboard/tasks", {
    headers: { Origin: "https://other.example" },
    form: { title: "No" },
  });
  expect(foreign.status()).toBe(403);
});
test("docs aliases, quick start, zoom-width reflow and theme controls", async ({ page }, info) => {
  await page.goto("http://127.0.0.1:3956/docs/architecture/overview/");
  await expect(page).toHaveURL(/\/docs\/architecture$/);
  expect(new URL(page.url()).port).toBe("3957");
  await review(page, info, "docs");
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("http://127.0.0.1:3956/");
  await page.getByRole("link", { name: "Quick start" }).click();
  await expect(page.locator("code")).toContainText("pnpm setup:local");
  await page.getByRole("button", { name: "Switch color theme" }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-theme",
    info.project.name.endsWith("dark") ? "light" : "dark",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("invalid input stays editable and a revoked session cannot save", async ({ page }) => {
  await page.goto("/signup");
  await register(page, account());
  await page.getByRole("button", { name: "New task" }).click();
  const title = page.getByRole("dialog").getByLabel("Title", { exact: true });
  await title.fill("   ");
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByRole("alert")).toContainText("Enter a title");
  await title.fill("After validation");
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByText("After validation", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "New task" }).click();
  await title.fill("Expired draft");
  const logout = await page.request.post("/logout", {
    headers: { Origin: new URL(page.url()).origin },
  });
  expect(logout.status()).toBe(200);
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByRole("status")).toContainText("session ended");
  await page.goto("/dashboard/tasks");
  await expect(page).toHaveURL(/login\?notice=expired/);
});
