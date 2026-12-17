"use client";

import { useState, useTransition } from "react";
import { Button } from "@mandela/ui";
import { clearPaymentIdempotencyKey, getPaymentIdempotencyKey, getSessionRetryStorage } from "../money/paymentIdempotency";

export function PayButtons({
  learnerId,
  balanceCents,
  action,
}: {
  learnerId: string;
  balanceCents: number;
  action: (input: { learnerId: string; amountCents: number; method: string; idempotencyKey: string }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function pay(amountCents: number) {
    start(async () => {
      const request = { learnerId, amountCents, method: "mpesa" };
      let key: string;
      try {
        key = await getPaymentIdempotencyKey(request, getSessionRetryStorage());
        const res = await action({ ...request, idempotencyKey: key });
        if (res.ok) {
          clearPaymentIdempotencyKey(getSessionRetryStorage(), key);
          setMsg("Payment received — receipt on its way — done");
        } else {
          setMsg(`${res.error ?? "Payment failed"}. Retry the same amount to safely check its status.`);
        }
      } catch {
        setMsg("We could not confirm the payment result. Retry the same amount to safely check its status.");
      }
    });
  }

  return (
    <div className="mt-s3 flex flex-wrap items-center gap-s3">
      <Button variant="primary" size="lg" onClick={() => pay(balanceCents)} disabled={pending}>
        {pending ? "Processing…" : `Pay full — KES ${(balanceCents / 100).toLocaleString("en-KE")}`}
      </Button>
      <Button variant="secondary" size="lg" onClick={() => pay(Math.round(balanceCents / 2))} disabled={pending}>
        Pay half
      </Button>
      {msg ? (
        <span className={`text-sm ${msg.endsWith(" — done") ? "text-ok" : "text-danger"}`} role="status">
          {msg}
        </span>
      ) : null}
    </div>
  );
}
