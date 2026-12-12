"use client";

import { Button } from "@mandela/ui";
import { notifyToast } from "@/components/ToastHost";

/**
 * Fee report PDF — streams the collections table from the API as A4 bytes.
 */
export function FeeReportPdfButton() {
  return (
    <Button
      variant="secondary"
      size="sm"
      className="min-h-[36px] rounded-[10px] sm:min-h-[32px]"
      onClick={() => {
        notifyToast({ tone: "ok", title: "Opening Fee Report PDF", body: "Generating A4 term report…" });
        window.open("/api/pdf?kind=fee-report", "_blank", "noopener");
      }}
    >
      Download PDF
    </Button>
  );
}
