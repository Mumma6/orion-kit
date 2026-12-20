import { CredentialsForm } from "../../../features/session/credentials";

export const metadata = { title: "Reset password" };
export default async function Reset({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <CredentialsForm mode="reset" token={token ?? ""} />;
}
