"use client";

import { useEffect } from "react";
import { Button } from "@mandela/ui";

const STALE_ACTION = /Server Action .*(not found|Failed to find)|Failed to find Server Action/i;

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // A dev-server restart leaves an old bundle pointing at stale action ids.
    // Reload once so the new bundle takes over — no manual hard-refresh.
    if (STALE_ACTION.test(error.message)) {
      try {
        const last = Number(sessionStorage.getItem("mandela-stale-action-reload") ?? 0);
        if (Date.now() - last > 8000) {
          sessionStorage.setItem("mandela-stale-action-reload", String(Date.now()));
          window.location.reload();
        }
      } catch {
        window.location.reload();
      }
    }
  }, [error]);

  return (
    <div className="grid min-h-dvh place-items-center p-s5 text-center">
      <div className="max-w-md">
        <p className="microlabel">Something broke</p>
        <h1 className="display mt-s3 text-[32px] text-ink-950">
          The page hit a snag.
        </h1>
        <p className="mt-s3 text-sm leading-relaxed text-muted">
          Nothing was lost — your data is safe in the school database. Try again, and if it keeps
          happening, tell the school office.
        </p>
        <div className="mt-s5 flex justify-center">
          <Button variant="primary" size="lg" onClick={reset}>
            Try again
          </Button>
        </div>
      </div>
    </div>
  );
}
