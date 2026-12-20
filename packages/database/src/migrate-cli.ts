import { loadLocal } from "@workspace/config/local";
import { migrateUrl } from "./migrate";
import { migrationTarget } from "./urls";
loadLocal("../..");
await migrateUrl(migrationTarget(process.env));
console.log("Applied Orion migrations.");
