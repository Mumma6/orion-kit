import type { NextConfig } from "next";
import { loadLocal } from "@workspace/config/local";
loadLocal("../../");
const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: [
    "postgres",
    "@neondatabase/serverless",
    "@trigger.dev/sdk",
    "react-email",
    "resend",
    "stripe",
    "better-auth",
    "drizzle-orm",
    "posthog-node",
    "@axiomhq/js",
  ],
  transpilePackages: [
    "@workspace/contracts",
    "@workspace/database",
    "@workspace/config",
    "@workspace/auth",
    "@workspace/payment",
    "@workspace/jobs",
    "@workspace/observability",
    "@workspace/email",
  ],
};
export default config;
