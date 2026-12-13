import { NextRequest, NextResponse } from "next/server";

/**
 * Lightweight health probe used by the /down page. It asks the API for the
 * school bootstrap (the same thing requireBootstrap needs) and reports ready
 * only when the API is reachable and a school is provisioned.
 */
const API_URL = process.env.MANDELA_API_URL ?? "http://localhost:4000";

function hostToTenant(host: string | null): string | undefined {
  if (!host) return undefined;
  const sub = host.split(":")[0]!.split(".")[0]!;
  return sub && sub !== "localhost" && sub !== "www" && !/^\d+\.\d+\.\d+\.\d+$/.test(sub) ? sub : undefined;
}

export async function GET(req: NextRequest) {
  const tenant = req.cookies.get("mandela_tenant")?.value ?? hostToTenant(req.headers.get("host"));
  try {
    const r = await fetch(`${API_URL}/web/bootstrap`, {
      headers: { ...(tenant ? { "x-mandela-host": `${tenant}.mandela.school` } : {}) },
      cache: "no-store",
    });
    if (!r.ok) return NextResponse.json({ ready: false }, { status: 503 });
    const body = (await r.json()) as { school?: unknown };
    return NextResponse.json({ ready: Boolean(body.school) }, { status: body.school ? 200 : 503 });
  } catch {
    return NextResponse.json({ ready: false }, { status: 503 });
  }
}
