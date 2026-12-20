import type { NextConfig } from "next";
import { preview, apiOrigin } from "@workspace/config/public";
import { loadLocal } from "@workspace/config/local";
loadLocal("../../", ["APP_ENV", "API_URL", "MAIL_MODE"]);
const config: NextConfig = {
  poweredByHeader: false,
  reactCompiler: true,
  transpilePackages: [
    "@workspace/ui",
    "@workspace/client",
    "@workspace/config",
    "@workspace/contracts",
  ],
  rewrites() {
    return Promise.resolve(
      preview() ? [] : [{ source: "/api/:path*", destination: apiOrigin() + "/api/:path*" }],
    );
  },
};
export default config;
