import { expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { resend } from "./transport";

it("sends a rendered React Email with a stable key and surfaces a Resend API refusal", async () => {
  const id = randomUUID();
  const letter = {
    id,
    subject: "Verify your email",
    link: "https://app.example.org/verify",
    recipient: "user@example.org",
  };
  const attempts: Request[] = [];
  const fakeFetch: typeof fetch = (url, init) => {
    attempts.push(new Request(url, init));
    if (attempts.length === 1)
      return Promise.resolve(
        Response.json({ name: "invalid_recipient", message: "rejected" }, { status: 422 }),
      );
    return Promise.resolve(Response.json({ id }));
  };
  vi.stubGlobal("fetch", fakeFetch);
  try {
    const send = resend("re_synthetic", "sender@example.org");
    await expect(send(letter)).rejects.toThrow("Email delivery failed.");
    await send(letter);
    expect(attempts).toHaveLength(2);
    for (const request of attempts) {
      expect(request.headers.get("Idempotency-Key")).toBe(id);
      const body = await request.text();
      expect(body).toContain("Verify your email");
      expect(body).toContain("<html");
      expect(body).toContain(letter.link);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});
