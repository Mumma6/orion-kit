import { createClient } from "@workspace/client";
import { apiOrigin, captureInbox } from "@workspace/config/public";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

export const metadata = { title: "Local inbox" };
export default async function Inbox() {
  await connection();
  if (!captureInbox()) notFound();
  const messages = await createClient({ baseUrl: apiOrigin() }).auth.inbox();
  return (
    <>
      <h1 className="title">Local inbox</h1>
      <p className="text-muted-foreground">
        Development mail only. Use synthetic addresses on this machine.
      </p>
      {!messages.length && <p>No messages yet.</p>}
      {messages.map(({ recipient, link, subject }) => (
        <section key={link} className="panel grid gap-2 p-4">
          <p className="text-sm wrap-anywhere">{recipient}</p>
          <a className="link" href={link}>
            {subject}
          </a>
        </section>
      ))}
      <Link href="/login" className="link">
        Back to sign in
      </Link>
    </>
  );
}
