import { resolve } from "node:path";
import { loadLocal } from "@workspace/config/local";
import { serverConfig } from "@workspace/config/server";
import { isProblem } from "@workspace/contracts/errors";
import { withDatabase } from "@workspace/database";
import { billing } from "./index";

loadLocal(resolve(import.meta.dirname, "../../.."));
const { database, stripe } = serverConfig();

if (!stripe) {
  console.error("Stripe is disabled. Configure billing before reconciling subscriptions.");
  process.exitCode = 1;
} else {
  try {
    const count = await withDatabase(database, (db) =>
      billing(db, stripe).reconcile(process.argv[2]),
    );
    console.info("Stripe customers reconciled", count);
  } catch (error) {
    console.error(isProblem(error) ? error.message : "Subscription reconciliation failed.");
    process.exitCode = 1;
  }
}
