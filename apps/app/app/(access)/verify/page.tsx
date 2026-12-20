import { CredentialsForm } from "../../../features/session/credentials";
export const metadata = { title: "Verify email" };
export default async function Verify({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <CredentialsForm mode="verify" token={token ?? ""} />;
}
