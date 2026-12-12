"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

export type ToastTone = "ok" | "warn" | "danger" | "neutral";

export interface ToastMessage {
  id: number;
  title: string;
  body?: string;
  tone: ToastTone;
}

const EVENT_NAME = "mandela-toast";

/** Trigger a Schoolhouse toast notification from any client component. */
export function notifyToast(input: { title: string; body?: string; tone?: ToastTone }) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(EVENT_NAME, {
      detail: {
        id: Date.now() + Math.random(),
        title: input.title,
        body: input.body,
        tone: input.tone ?? "ok",
      } satisfies ToastMessage,
    }),
  );
}

const DOT_TONE: Record<ToastTone, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  danger: "bg-danger",
  neutral: "bg-ink-400",
};

export function ToastHost() {
  const [items, setItems] = useState<ToastMessage[]>([]);

  useEffect(() => {
    function onToast(event: Event) {
      const detail = (event as CustomEvent<ToastMessage>).detail;
      if (!detail) return;
      setItems((prev) => [...prev.slice(-3), detail]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== detail.id));
      }, 4500);
    }
    window.addEventListener(EVENT_NAME, onToast);
    return () => window.removeEventListener(EVENT_NAME, onToast);
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-3 top-3 z-[60] flex flex-col items-end gap-2 sm:left-auto sm:right-4 sm:top-4 sm:w-full sm:max-w-sm"
    >
      {items.map((t) => (
        <div
          key={t.id}
          role={t.tone === "danger" ? "alert" : "status"}
          className="animate-fade-in pointer-events-auto flex w-full items-start gap-2.5 rounded-[16px] border border-border bg-surface px-3.5 py-3 text-ink-950"
        >
          <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${DOT_TONE[t.tone]}`} />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold leading-snug">{t.title}</p>
            {t.body ? <p className="mt-0.5 text-[12px] leading-snug text-muted">{t.body}</p> : null}
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setItems((prev) => prev.filter((item) => item.id !== t.id))}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-paper-100 hover:text-ink-950"
          >
            <X size={14} aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
