import type { NextConfig } from "next";
import { publicLinks } from "@workspace/config/public";
import { loadLocal } from "@workspace/config/local";
loadLocal("../../", ["APP_ENV", "APP_URL", "DOCS_URL"]);
const config: NextConfig = {
  poweredByHeader: false,
  reactCompiler: true,
  transpilePackages: ["@workspace/ui", "@workspace/config"],
  redirects() {
    const { app, docs } = publicLinks();
    return Promise.resolve([
      ...(docs
        ? [{ source: "/docs/:path*", destination: docs + "/docs/:path*", permanent: false }]
        : []),
      ...(app
        ? ["login", "signup", "forgot", "reset", "verify", "dashboard/:path*"].map((path) => ({
            source: "/" + path,
            destination: app + "/" + path,
            permanent: false,
          }))
        : []),
    ]);
  },
};
export default config;
