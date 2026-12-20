import { afterEach, expect, it, vi } from "vitest";
import { createClient } from "../src/index";
const client = createClient({ baseUrl: "https://api.example.org", actor: "alice" });
afterEach(() => vi.unstubAllGlobals());
it("scopes changes and preserves the API failure code", async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({ code: "ACCOUNT_CHANGED", error: "Account changed." }, { status: 409 }),
    );
  vi.stubGlobal("fetch", send);
  await expect(client.tasks.remove(2)).rejects.toMatchObject({
    status: 409,
    code: "ACCOUNT_CHANGED",
  });
  const call = send.mock.calls[0];
  expect(call?.[0]).toBe("https://api.example.org/api/tasks/2");
  expect(new Headers(call?.[1]?.headers).get("x-orion-actor")).toBe("alice");
  expect(call?.[1]).toMatchObject({ redirect: "error", cache: "no-store", method: "DELETE" });
});
it("rejects unexpected fields and unsafe redirect targets", async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ ok: true, token: "private" }))
    .mockResolvedValueOnce(Response.json({ url: "javascript:alert(1)" }));
  vi.stubGlobal("fetch", send);
  await expect(client.auth.signOut()).rejects.toMatchObject({ status: 502 });
  await expect(client.billing.portal()).rejects.toMatchObject({ status: 502 });
});

it("accepts only a public email delivery status", async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ delivery: "restricted" }))
    .mockResolvedValueOnce(Response.json({ delivery: "configured", key: "secret" }));
  vi.stubGlobal("fetch", send);
  expect(await client.auth.delivery()).toEqual({ delivery: "restricted" });
  expect(send.mock.calls[0]?.[0]).toBe("https://api.example.org/api/auth/delivery");
  await expect(client.auth.delivery()).rejects.toMatchObject({ status: 502 });
});
