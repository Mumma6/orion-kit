export type MailEnvelope = {
  id: string;
  to: string;
  subject: string;
  html: string;
};
export type MailTransport = (mail: MailEnvelope) => Promise<void>;

export function resend(api: { key: string; from: string }, send = fetch): MailTransport {
  return async ({ id, to, subject, html }) => {
    const result = await send("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(4500),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${api.key}`,
        "Idempotency-Key": id,
      },
      body: JSON.stringify({ from: api.from, to: [to], subject, html }),
    });
    if (!result.ok) throw Error("Email delivery failed");
  };
}
