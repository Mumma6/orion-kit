import { brand } from "@workspace/config/brand";
import { createElement } from "react";
import { Resend } from "resend";
import { render } from "react-email";
import { subjects } from "./layout";
import VerifyAddress from "./templates/verify";
import ResetPassword from "./templates/reset";

interface Delivery {
  id: string;
  recipient: string;
  subject: string;
  link: string;
}
export type MailTransport = (letter: Delivery) => Promise<void>;

export function resend(key: string, from: string): MailTransport {
  const client = new Resend(key);
  return async ({ id, recipient, subject, link }) => {
    if (subject !== subjects.verify && subject !== subjects.reset)
      throw Error("Unknown account email.");
    const template = subject === subjects.verify ? VerifyAddress : ResetPassword;
    const html = await render(createElement(template, { link }));
    const { data, error } = await client.emails.send(
      { from, to: recipient, subject: `${brand.name} · ${subject}`, html },
      { idempotencyKey: id, signal: AbortSignal.timeout(5000) },
    );
    if (error || !data?.id) throw Error("Email delivery failed.");
  };
}
