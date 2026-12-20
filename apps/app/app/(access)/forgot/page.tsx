import { CredentialsForm } from "../../../features/session/credentials";

export const metadata = { title: "Recover access" };
export default function Forgot() {
  return <CredentialsForm mode="forgot" />;
}
