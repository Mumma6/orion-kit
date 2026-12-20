import { renderToStaticMarkup } from "react-dom/server";
import type { Pool } from "pg";
import { brand } from "../brand.js";
import type { Config } from "../config.js";
import { transaction, Problem } from "../db.js";

export function message(subject: string, link: string) {
  return (
    <article
      style={{
        padding: 32,
        color: "#192736",
        background: "#f6f7fb",
        fontFamily: "Arial,sans-serif",
      }}
    >
      <strong style={{ color: "#5941c3" }}>✦ {brand.name}</strong>
      <h1>{subject}</h1>
      <p>This link expires in one hour. If you did not request it, you can ignore this email.</p>
      <a
        style={{
          display: "inline-block",
          borderRadius: 9,
          padding: "14px 20px",
          color: "white",
          background: "#5336b5",
        }}
        href={link}
      >
        {subject}
      </a>
    </article>
  );
}
export async function deliver(pool: Pool, settings: Config, send = fetch) {
  const api = settings.resend;
  if (!api) return false;
  return transaction(pool, async (db) => {
    const next = await db.query(
      `SELECT id,recipient,subject,link FROM mail WHERE NOT capture AND retry_at<=now() AND attempts<5 AND created_at>now()-interval '1 hour' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED`,
    );
    const row = next.rows[0];
    if (!row) return false;
    try {
      const result = await send("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(4500),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${api.key}`,
          "Idempotency-Key": row.id,
        },
        body: JSON.stringify({
          from: api.from,
          to: [row.recipient],
          subject: `${brand.name} · ${row.subject}`,
          html: renderToStaticMarkup(message(row.subject, row.link)),
        }),
      });
      if (!result.ok) throw Error();
    } catch {
      await db.query(
        "UPDATE mail SET attempts=attempts+1,retry_at=now()+interval '30 seconds'*(attempts+1) WHERE id=$1",
        [row.id],
      );
      console.error(JSON.stringify({ event: "mail.retry", id: row.id }));
      return false;
    }
    await db.query("DELETE FROM mail WHERE id=$1", [row.id]);
    return true;
  });
}
export async function enqueue(
  pool: Pool,
  settings: Config,
  recipient: string,
  action: "verify" | "reset",
  token: string,
) {
  if (settings.mail === "disabled") throw new Problem(503, "Mail delivery is disabled.");
  const link = `${settings.origin}/${action}?token=${encodeURIComponent(token)}`;
  const subject = action === "verify" ? "Verify your email" : "Reset your password";
  await pool.query(
    "INSERT INTO mail(recipient,subject,link,capture) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
    [recipient, subject, link, settings.mail === "capture"],
  );
  await deliver(pool, settings);
}
