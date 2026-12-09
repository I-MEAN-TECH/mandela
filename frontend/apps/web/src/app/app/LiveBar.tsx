"use client";

import { LiveRefresh } from "@/components/LiveRefresh";

/**
 * AppLiveBar — clean live-sync status pill: polls /api/watch every 15s and
 * refreshes the RSC tree when school data changes.
 */
export function AppLiveBar() {
  return (
    <div className="inline-flex items-center rounded-pill border border-border bg-surface px-3 py-1.5 shadow-1">
      <LiveRefresh
        intervalMs={15000}
        label="LIVE"
        watch={async () => {
          const r = await fetch("/api/watch", { cache: "no-store" });
          if (!r.ok) throw new Error("watch");
          const body = (await r.json()) as { hash?: string };
          return body.hash ?? "0";
        }}
      />
    </div>
  );
}
