import { readdirSync } from "node:fs";
import { config, loadLocal } from "@workspace/config/server";
import { database } from "@workspace/database";
import { migrate, migrations } from "@workspace/database/migrate";
import { billing } from "@workspace/payment";
import { runJobs } from "@workspace/jobs";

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
        status.rows[0].versions !== readdirSync(migrations).filter((f) => f.endsWith(".sql")).length
      )
        throw Error("Pending migrations");
      console.log(
        `Database ready · ${settings.mode} · ${settings.origin} · mail ${settings.mail} · billing ${settings.stripe ? "enabled" : "off"}`,
      );
      break;
    }
    case "sync":
      if (!settings.stripe) throw Error();
      await billing(pool, settings).reconcile();
      console.log("Billing reconciliation complete.");
      break;
    case "jobs": {
      const report = await runJobs(pool, settings);
      console.log(JSON.stringify(report));
      if (report.failed) process.exitCode = 1;
      break;
    }
    default:
      throw Error();
  }
} catch (error) {
  const hints: Record<string, string> = {
    sync: "Check Stripe configuration and subscription mappings.",
    doctor: "Run setup:local or check the database and pending migrations.",
    migrate: "Check connectivity and apps/docs/content/migration.md for legacy prerequisites.",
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
