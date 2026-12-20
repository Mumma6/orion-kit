import { EmailForm } from "../../../features/session/email-form";
export const metadata = { title: "Create account" };
export default function Signup() {
  return <EmailForm mode="signup" />;
}
