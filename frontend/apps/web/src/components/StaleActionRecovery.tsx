"use client";

import { useEffect } from "react";

/**
 * Dev-server restarts regenerate Server Action ids. The browser can hold a
 * client bundle that still points at the old ids, which surfaces as
 * "Server Action ... was not found" / "Failed to find Server Action".
 *
 * That is never a data problem — a fresh bundle fixes it. This guard watches
 * for that exact error and reloads the page once so the user never has to
 * hard-refresh by hand. A short lockout stops a reload loop.
 */
const STALE_ACTION = /Server Action .*(not found|Failed to find)|Failed to find Server Action/i;
const LOCK_KEY = "mandela-stale-action-reload";
const LOCK_MS = 8000;

function looksStale(text: string): boolean {
  return STALE_ACTION.test(text);
}

function tryReload() {
  try {
    const last = Number(sessionStorage.getItem(LOCK_KEY) ?? 0);
    if (Date.now() - last < LOCK_MS) return false;
    sessionStorage.setItem(LOCK_KEY, String(Date.now()));
  } catch {
    // sessionStorage blocked — still reload, but rely on natural timing.
  }
  window.location.reload();
  return true;
}

export function StaleActionRecovery() {
  useEffect(() => {
    function onError(event: ErrorEvent) {
      const msg = String(event.error?.message ?? event.message ?? "");
      if (looksStale(msg)) tryReload();
    }
    function onRejection(event: PromiseRejectionEvent) {
      const reason = event.reason as { message?: string } | string | undefined;
      const msg = typeof reason === "string" ? reason : String(reason?.message ?? "");
      if (looksStale(msg)) tryReload();
    }
    function onMessage(event: MessageEvent) {
      const data = event.data as { type?: string; message?: string } | undefined;
      if (data && looksStale(`${data.type ?? ""} ${data.message ?? ""}`)) tryReload();
    }
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener("message", onMessage);
    };
  }, []);
  return null;
}
