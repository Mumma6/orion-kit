import { EmailForm } from "../../../features/session/email-form";

export const metadata = { title: "Recover access" };
export default function Forgot() {
  return <EmailForm mode="forgot" />;
}
