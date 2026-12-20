import { it, expect, vi } from "vitest";
import { observe } from "./index";
it("limits the SDK boundary to safe operational fields and product event names", async () => {
  const input = {
    requestId: "a",
    operation: "POST /api/tasks",
    status: 201,
    durationMs: 3,
    token: "private",
  };
  const sinks = {
    ingest: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    capture: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
  };
  await observe({}, input, sinks);
  expect(sinks.ingest).not.toHaveBeenCalled();
  expect(sinks.capture).not.toHaveBeenCalled();
  const axiom = { token: "key", dataset: "orion" };
  const posthog = { key: "project", host: "https://eu.i.posthog.com" };
  await observe({ axiom, posthog }, input, sinks);
  expect(sinks.ingest).toHaveBeenCalledWith(axiom, {
    requestId: "a",
    operation: "POST /api/tasks",
    status: 201,
    durationMs: 3,
  });
  expect(sinks.capture).toHaveBeenCalledWith(posthog, "task_created");
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    sinks.ingest.mockRejectedValueOnce(Error("private"));
    await observe({ axiom, posthog }, { ...input, status: 403 }, sinks);
    expect(sinks.capture).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({ requestId: "a", failed: "axiom" }),
    );
  } finally {
    log.mockRestore();
  }
});

it("reports SDK rejection without printing provider responses", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json({ message: "private response" }, { status: 403 }))),
  );
  try {
    await observe(
      {
        axiom: { token: "example", dataset: "test" },
        posthog: { key: "example", host: "https://eu.i.posthog.com" },
      },
      { requestId: "req", operation: "POST /api/tasks", durationMs: 35, status: 201 },
    );
    expect(log.mock.calls).toEqual([
      [JSON.stringify({ requestId: "req", failed: "axiom" })],
      [JSON.stringify({ requestId: "req", failed: "posthog" })],
    ]);
  } finally {
    vi.unstubAllGlobals();
    log.mockRestore();
  }
});
