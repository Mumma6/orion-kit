import { expect, it } from "vitest";
import { entitlement } from "../src/billing";
import { taskInput, taskQuery, taskSchema } from "../src/tasks";
it("limits editing to valid calendar dates and public task fields", () => {
  const draft = { title: "  Hello ", description: "", status: "todo", due: "2028-02-29" };
  expect(taskInput.parse(draft).title).toBe("Hello");
  for (const change of [
    { due: "2027-02-29" },
    { title: " " },
    { userId: "other" },
    { id: 1 },
    { status: "invalid" },
  ])
    expect(taskInput.safeParse({ ...draft, ...change }).success).toBe(false);
  const now = new Date().toISOString();
  const task = { ...draft, id: 1, revision: 1, createdAt: now, updatedAt: now };
  expect(taskSchema.parse(task)).toEqual(task);
  expect(taskSchema.safeParse({ ...task, userId: "secret" }).success).toBe(false);
  expect(taskQuery.parse({})).toEqual({ status: "all", page: 1, q: "" });
  expect(taskQuery.safeParse({ page: "0" }).success).toBe(false);
});
it("grants access only for a verified current subscription", () => {
  const now = new Date("2026-01-01");
  const verified = {
    plan: "pro",
    periodEnd: new Date("2026-01-02"),
    status: "active",
    customerVerified: true,
  } as const;
  expect(entitlement(verified, now)).toBe("pro");
  expect(entitlement({ ...verified, status: "trialing" }, now)).toBe("pro");
  expect(entitlement({ ...verified, periodEnd: now }, now)).toBe("free");
  expect(entitlement({ ...verified, customerVerified: false }, now)).toBe("free");
  for (const status of ["canceled", "paused", "past_due", "incomplete", "unpaid", null])
    expect(entitlement({ ...verified, status }, now)).toBe("free");
});
