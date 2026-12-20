import { captureInbox } from "@workspace/config/public";
import { connection } from "next/server";
import { Button } from "@workspace/ui/button";
import Link from "next/link";

export const metadata = { title: "Check your inbox" };
export default async function Sent() {
  await connection();
  return (
    <>
      <h1 className="title">Check your inbox</h1>
      <p className="text-muted-foreground">
        If your account needs verification or recovery, use the link in your email. If a
        verification link hasn’t arrived, sign in with your password to request a new one.
      </p>
      {captureInbox() && (
        <Button asChild>
          <Link prefetch={false} href="/mail">
            Open local inbox
          </Link>
        </Button>
      )}
      <Link href="/login" className="link">
        Back to sign in
      </Link>
    </>
  );
}
