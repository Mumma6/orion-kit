import { readdirSync } from "node:fs";
import { config, loadLocal, localDatabase } from "../src/config.js";
import { database } from "../src/db.js";
import { migrate } from "./migrate.js";
import { provider, reconcile } from "../src/billing/stripe.js";
import { deliver } from "../src/identity/mail.js";
import { create } from "../src/tasks/model.js";

loadLocal();
const settings = config(process.env);
const pool = database(settings.db);
const command = process.argv[2];
try {
  switch (command) {
    case "migrate":
      await migrate(pool);
      console.log("Migrations applied.");
      break;
    case "doctor": {
      const status = await pool.query("SELECT count(*)::int AS versions FROM orion_versions");
      if (
        status.rows[0].versions !==
        readdirSync("migrations").filter((f) => f.endsWith(".sql")).length
      )
        throw Error("Pending migrations");
      console.log(
        `Database ready · ${settings.mode} · ${settings.origin} · mail ${settings.mail} · billing ${settings.stripe ? "enabled" : "off"}`,
      );
      break;
    }
    case "seed": {
      if (settings.mode !== "local") throw Error();
      localDatabase(settings.db);
      const row = await pool.query("SELECT id FROM users WHERE email=$1 AND email_verified", [
        process.env.SEED_EMAIL?.toLowerCase(),
      ]);
      if (!row.rowCount) throw Error();
      const user = row.rows[0].id;
      const existing = await pool.query("SELECT 1 FROM tasks WHERE user_id=$1 LIMIT 1", [user]);
      if (!existing.rowCount)
        await create(pool, user, { title: "Example · Customize your workspace" });
      console.log("Local workspace ready.");
      break;
    }
    case "sync":
      if (!settings.stripe) throw Error();
      await reconcile(pool, provider(settings.stripe));
      console.log("Billing reconciliation complete.");
      break;
    case "jobs": {
      await pool.query("DELETE FROM requests WHERE until_at<now()");
      await pool.query('DELETE FROM session WHERE "expiresAt"<now()');
      await pool.query('DELETE FROM verification WHERE "expiresAt"<now()');
      await pool.query("DELETE FROM mail WHERE created_at<now()-interval '1 hour'");
      let processed = 0;
      while (processed < 20 && (await deliver(pool, settings))) processed++;
      const failed = await pool.query(
        "SELECT count(*)::int AS n FROM mail WHERE NOT capture AND attempts>0",
      );
      console.log(JSON.stringify({ processed, failed: failed.rows[0].n }));
      if (failed.rows[0].n) process.exitCode = 1;
      break;
    }
    default:
      throw Error();
  }
} catch (error) {
  const hints: Record<string, string> = {
    seed: "Use SEED_EMAIL for a verified local user.",
    sync: "Check Stripe configuration and subscription mappings.",
    doctor: "Run setup:local or check the database and pending migrations.",
    migrate: "Check connectivity and docs/migration.md for legacy prerequisites.",
  };
  const diagnostic =
    error instanceof Error &&
    /^(Resolve |Changed migration |Reconcile inconsistent )/.test(error.message)
      ? error.message
      : "";
  console.error(
    "Command failed.",
    hints[command ?? ""] ?? "Review the database connection.",
    diagnostic,
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
