import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getFrontendSecurityHeaders } from "../../securityHeaders";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

/** Where the product app lives (site deploys on the root, product on app.<tld>). */
const APP_ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";

const nextConfig: NextConfig = {
  outputFileTracingRoot: repoRoot,
  async headers() {
    return [{ source: "/:path*", headers: getFrontendSecurityHeaders({
      production: process.env.NODE_ENV === "production",
      tlsVerified: process.env.MANDELA_TLS_VERIFIED === "true",
    }) }];
  },
  // Fully static marketing site — every page prerenders. No server data: no
  // API dependency for rendering. The ONE proxy below exists so the parent
  // phone-CTA can request an OTP without a cross-origin request (the product
  // API intentionally allows no browser origins).
  async rewrites() {
    return [
      { source: "/otp", destination: `${APP_ORIGIN}/api/auth/otp` },
    ];
  },
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
