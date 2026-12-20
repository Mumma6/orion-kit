import { expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { tasks } from "@trigger.dev/sdk";
import { dispatchMail } from "./index";
import { mailPayload, mailTaskId } from "./payload";

it("submits only an opaque ID and deduplicates API and schedule triggers", async () => {
  const id = randomUUID();
  const dispatch = vi.spyOn(tasks, "trigger").mockImplementation(() => {
    throw Error("offline");
  });
  try {
    expect(mailPayload.safeParse({ id, link: "private" }).success).toBe(false);
    await expect(dispatchMail("invalid")).rejects.toThrow();
    expect(dispatch).not.toHaveBeenCalled();
    await expect(dispatchMail(id)).rejects.toThrow("offline");
    await expect(dispatchMail(id)).rejects.toThrow("offline");
    const [first, second] = dispatch.mock.calls;
    expect(first?.[0]).toBe(mailTaskId);
    expect(first?.[1]).toEqual({ id });
    expect(first?.[2]?.idempotencyKey).toBeTruthy();
    expect(second?.[2]?.idempotencyKey).toEqual(first?.[2]?.idempotencyKey);
  } finally {
    dispatch.mockRestore();
  }
});
