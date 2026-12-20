import { CredentialsForm } from "../../../features/session/credentials";
export const metadata = { title: "Sign in" };

function noticeText(value: string) {
  switch (value) {
    case "verified":
      return "Email verified. Sign in to continue.";
    case "expired":
      return "Your session ended. Sign in again.";
    case "reset":
      return "Password updated. Sign in again.";
    case "deleted":
      return "Account deleted.";
    default:
      return null;
  }
}

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const notice = noticeText((await searchParams).notice ?? "");
  return (
    <>
      {notice && (
        <p role="status" className="rounded-xl bg-accent p-3 text-sm text-accent-foreground">
          {notice}
        </p>
      )}
      <CredentialsForm mode="login" />
    </>
  );
}
