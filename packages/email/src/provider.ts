import type { Config } from "@workspace/config/server";
import { resend, type MailTransport } from "./transport.js";

// Both the first attempt and the retry worker resolve the same adapter here.
export function mailTransport(settings: Config): MailTransport | undefined {
  return settings.resend ? resend(settings.resend) : undefined;
}
