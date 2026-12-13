"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Button } from "@mandela/ui";

/**
 * Back control for detail pages. Uses the browser history so the reader
 * returns to wherever they came from, and falls back to `href` on a cold
 * link (opened directly, no history).
 */
export function BackButton({ href, label = "Back" }: { href: string; label?: string }) {
  const router = useRouter();
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      className="min-h-[40px] whitespace-nowrap sm:min-h-[34px]"
      onClick={() => {
        if (typeof window !== "undefined" && window.history.length > 1) router.back();
        else router.push(href);
      }}
      aria-label={`${label} to the previous page`}
    >
      <ChevronLeft size={14} className="mr-1" />
      {label}
    </Button>
  );
}
