import { CredentialsForm } from "../../../features/session/credentials";
export const metadata = { title: "Create account" };
export default function Signup() {
  return <CredentialsForm mode="signup" />;
}
