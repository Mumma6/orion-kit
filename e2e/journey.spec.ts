import { randomUUID } from "node:crypto";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { viewer } from "@workspace/contracts/account";
import { AxeBuilder } from "@axe-core/playwright";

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
test("verified access, task CRUD and status navigation", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/signup");
  const email = account();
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
  await page.getByRole("link", { name: "Completed 1" }).click();
  await expect(page.locator(".tasklist li")).toHaveCount(1);
  await review(page, info, "tasks");
  await page.getByRole("link", { name: "Overview" }).click();
  await expect(page.getByText("50% complete")).toBeVisible();
  await review(page, info, "dashboard");

  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByLabel("Display name")).toBeVisible();
  await review(page, info, "settings");
  await page.getByLabel("Display name").fill("Sam");
  await page.getByLabel("Time zone").selectOption("Europe/Stockholm");
  await page.getByRole("combobox", { name: "Theme", exact: true }).selectOption("dark");
  await page.getByLabel("Default status").selectOption("in-progress");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByRole("status")).toHaveText("Changes saved.");
  await page.reload();
  await expect(page.getByLabel("Display name")).toHaveValue("Sam");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByLabel("Time zone")).toHaveValue("Europe/Stockholm");
  await page.getByRole("link", { name: "Insights" }).click();
  await expect(page.getByRole("heading", { name: "Insights" })).toBeVisible();
  await review(page, info, "insights");
  await page.getByRole("link", { name: "Billing", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Free", exact: true })).toBeVisible();
  await expect(page.getByText("Payments are disabled")).toBeVisible();
  await review(page, info, "billing");
  await page.goto("/dashboard/billing?returned=1");
  await expect(page.getByRole("heading", { name: "Free", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await page.getByRole("button", { name: "New task" }).click();
  await expect(page.getByRole("dialog").getByRole("combobox", { name: "Status" })).toHaveValue(
    "in-progress",
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Delete Verify database backups" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete task" }).click();
  await expect(page.getByText("Verify database backups", { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".tasklist li")).toHaveCount(1);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Recover access" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await emailLink(page, email, "Reset your password");
  const changed = `${password} changed`;
  await expect(page.getByRole("heading", { name: "Reset password" })).toBeVisible();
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

test("anonymous routes, docs links, reflow and theme", async ({ page }, info) => {
  await page.goto("/dashboard/tasks");
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("http://127.0.0.1:3000");
  await review(page, info, "web");
  await page.getByText("Connect PostgreSQL", { exact: true }).click();
  await expect(page.getByText("2 / 3 complete")).toBeVisible();
  await page.getByRole("button", { name: "Switch color theme" }).click();
  await expect(page.locator("html")).toHaveClass(
    info.project.name.endsWith("light") ? /dark/ : /light/,
  );
  await page.getByRole("link", { name: "Quick start" }).click();
  await expect(page.locator("code")).toContainText("pnpm setup:local");
  await page.setViewportSize({ width: 320, height: 780 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto("http://127.0.0.1:3000/docs/architecture");
  await expect(page).toHaveURL(/3004\/docs\/architecture\/?$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Architecture");
  await page.setViewportSize(info.project.use.viewport ?? { width: 1280, height: 840 });
  await review(page, info, "docs");
});

test("optimistic row recovers after failure and revocation stops a write", async ({ page }) => {
  await page.goto("/signup");
  await register(page, account());
  await create(page, "Private draft");
  const toggle = page.getByRole("button", { name: "Complete Private draft" });
  let release: () => void = () => {
    throw Error("Pending request was never created");
  };
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/tasks/*",
    async (route) => {
      await waiting;
      await route.fulfill({ status: 503, json: { error: "Service unavailable." } });
    },
    { times: 1 },
  );
  await toggle.click();
  try {
    await expect(page.getByRole("button", { name: "Reopen Private draft" })).toBeDisabled();
  } finally {
    release();
  }
  await expect(toggle).toBeEnabled();
  await page.reload();
  await expect(toggle).toBeEnabled();
  await page.getByRole("button", { name: "New task" }).click();
  const title = page.getByRole("dialog").getByLabel("Title", { exact: true });
  await title.fill("   ");
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByRole("alert")).toContainText("Enter a title");
  await title.fill("After logout");
  const current = viewer.parse(await (await page.request.get("/api/account")).json());
  const logout = await page.request.post("/api/auth/sign-out", {
    headers: { origin: new URL(page.url()).origin, "x-orion-actor": current.id },
    data: {},
  });
  expect(logout.status()).toBe(200);
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByRole("status")).toContainText("session ended");
});

test("account changes clear other tabs", async ({ page, context }) => {
  await page.goto("/signup");
  await register(page, account());
  await create(page, "Private draft");
  const tab = await context.newPage();
  await tab.goto("/dashboard");
  await expect(tab.getByText("Private draft", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(tab).toHaveURL(/\/login$/);
  await page.goto("/signup");
  await register(page, account());
  await tab.goto("/dashboard/tasks");
  await expect(tab.getByText("No tasks yet")).toBeVisible();
  await expect(tab.getByText("Private draft", { exact: true })).toHaveCount(0);
});

test("acknowledged deletion closes the dialog even if refresh fails", async ({ page }) => {
  await page.goto("/signup");
  await register(page, account());
  await create(page, "Retire draft");
  await page.getByRole("button", { name: "Delete Retire draft" }).click();
  await page.route(/\/api\/tasks\?/, (route) =>
    route.fulfill({ status: 503, json: { error: "Could not refresh." } }),
  );
  await page.getByRole("dialog").getByRole("button", { name: "Delete task" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Could not refresh.")).toBeVisible();
  await page.unrouteAll();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("No tasks yet")).toBeVisible();
});
