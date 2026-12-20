import { createClient } from "@workspace/client";
import { describe, expect, it } from "vitest";
import { completion, parseFilters, taskUrl } from "./presentation";
import { taskOptions } from "./queries";

describe("task views", () => {
  it("counts completed work against all non-cancelled tasks", () => {
    expect(
      completion({ total: 6, counts: { todo: 1, "in-progress": 1, completed: 1, cancelled: 3 } }),
    ).toBe(33);
    expect(
      completion({ total: 2, counts: { todo: 0, "in-progress": 0, completed: 0, cancelled: 2 } }),
    ).toBe(0);
  });
  it("preserves encoded searches and typed pagination in shareable links", () => {
    const filters = parseFilters({ q: " R&D + 🪐 ", status: "in-progress", page: "3" });
    const params = new URL(taskUrl(filters), "https://app.example.org").searchParams;
    expect(parseFilters(Object.fromEntries(params))).toEqual({
      q: "R&D + 🪐",
      status: "in-progress",
      page: 3,
    });
    expect(parseFilters({ page: "0", status: "done" })).toEqual({ q: "", page: 1, status: "all" });
  });
  it("separates cached reads by actor and every list input", () => {
    const api = createClient({ baseUrl: "" });
    const query = parseFilters({});
    const key = taskOptions(api, "alice", query).queryKey;
    expect(taskOptions(api, "bob", query).queryKey).not.toEqual(key);
    for (const field of [{ page: 2 }, { q: "new" }, { status: "todo" }] as const)
      expect(taskOptions(api, "alice", { ...query, ...field }).queryKey).not.toEqual(key);
  });
});
