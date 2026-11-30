export interface FrontendSecurityEnvironment {
  production: boolean;
  tlsVerified: boolean;
}

export interface FrontendSecurityHeader {
  key: string;
  value: string;
}

export function getFrontendSecurityHeaders(
  environment: FrontendSecurityEnvironment,
): FrontendSecurityHeader[] {
  const developmentConnectSources = environment.production
    ? ""
    : " http://localhost:4000 ws://localhost:3000";
  const policy = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self' 'unsafe-inline'" + (environment.production ? "" : " 'unsafe-eval'"),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    `connect-src 'self' https: wss:${developmentConnectSources}`,
  ].join("; ");

  const headers: FrontendSecurityHeader[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    { key: "Content-Security-Policy-Report-Only", value: policy },
  ];

  if (environment.production && environment.tlsVerified) {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" });
  }

  return headers;
}
