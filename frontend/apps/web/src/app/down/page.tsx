"use client";

import { useEffect, useState } from "react";

/**
 * /down — shown only when the API cannot return the school bootstrap.
 * It checks /api/health and sends the user back to the app the moment the
 * API is reachable again, so a restart never leaves them stuck here.
 */
export default function Down() {
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function probe() {
      setChecking(true);
      try {
        const r = await fetch("/api/health", { cache: "no-store" });
        if (cancelled) return;
        if (r.ok) {
          window.location.replace("/");
          return;
        }
        setMessage("Still starting up — retrying automatically…");
      } catch {
        if (!cancelled) setMessage("Still starting up — retrying automatically…");
      } finally {
        if (!cancelled) {
          setChecking(false);
          timer = setTimeout(probe, 4000);
        }
      }
    }

    probe();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <div className="grid min-h-dvh place-items-center p-s5 text-center">
      <div>
        <h1 className="text-lg font-semibold">The school system is starting up</h1>
        <p className="mx-auto mt-s2 max-w-md text-sm text-muted">
          We can&apos;t reach the school server yet. This page retries on its own and takes you in as
          soon as it is ready — no reload needed.
        </p>
        <p className="mx-auto mt-s2 max-w-md text-sm text-muted">
          If this stays for more than a minute, run{" "}
          <code className="rounded bg-paper-100 px-1 py-0.5 text-xs">pnpm provision:school</code> then{" "}
          <code className="rounded bg-paper-100 px-1 py-0.5 text-xs">pnpm seed:demo</code> from the
          backend.
        </p>
        {message ? (
          <p className="mt-s3 text-[12px] text-muted" role="status" aria-live="polite">
            {checking ? "Checking…" : message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
