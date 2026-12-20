import { createClient } from "@workspace/client";
import { apiOrigin, preview } from "@workspace/config/public";
import Link from "next/link";
import { connection } from "next/server";
import { CredentialsForm } from "./credentials";

export async function EmailForm({ mode }: { mode: "signup" | "forgot" }) {
  await connection();
  if (preview()) return null;

  // A slow or older API must not take down the form during an independent rollout.
  const { auth } = createClient({ baseUrl: apiOrigin() });
  const status = await auth.delivery(AbortSignal.timeout(5000)).catch(() => null);
  if (status?.delivery === "disabled") {
    return (
      <>
        <h1 className="title">{mode === "signup" ? "Signups paused" : "Recovery paused"}</h1>
        <p className="text-muted-foreground">
          We can’t send {mode === "signup" ? "verification emails" : "password reset links"} right
          now. Please try again later.
        </p>
        <Link href="/login" className="link">
          Back to sign in
        </Link>
      </>
    );
  }
  return <CredentialsForm mode={mode} restricted={status?.delivery === "restricted"} />;
}
