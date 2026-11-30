import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getFrontendSecurityHeaders } from "../../securityHeaders";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

const nextConfig: NextConfig = {
  // The API is the only backend; all data flows through server components/actions.
  outputFileTracingRoot: repoRoot,
  async headers() {
    return [{ source: "/:path*", headers: getFrontendSecurityHeaders({
      production: process.env.NODE_ENV === "production",
      tlsVerified: process.env.MANDELA_TLS_VERIFIED === "true",
    }) }];
  },
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
