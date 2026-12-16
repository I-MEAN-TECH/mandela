"use client";

import { useState, useTransition } from "react";
import { Button, Wizard } from "@mandela/ui";
import { notifyToast } from "@/components/ToastHost";

const INPUT = "h-11 w-full rounded-sm border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-primary";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-ink-700">{label}</span>
      {children}
    </label>
  );
}

/** Broadcast — a 3-step form: message, audience, check. */
export function BroadcastForm({
  action,
}: {
  action: (input: { title: string; body: string; urgency: string; audience: Record<string, unknown> }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [key, setKey] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [urgency, setUrgency] = useState("update");
  const [audience, setAudience] = useState("all");
  const [, start] = useTransition();

  const audienceLabel = audience === "staff" ? "Staff only" : audience === "guardians" ? "Parents only" : "Everyone";
  const urgencyLabel = urgency === "alert" ? "Alert (push + SMS)" : "Update (digest)";

  async function submit() {
    return new Promise<string | null | { error: string }>((resolve) => {
      start(async () => {
        const res = await action({ title: title.trim(), body: body.trim(), urgency, audience: { [audience]: true } });
        if (!res.ok) return resolve({ error: res.error ?? "Failed to send" });
        const text = `Sent to ${audienceLabel.toLowerCase()} as ${urgency === "alert" ? "an alert" : "an update"}.`;
        notifyToast({ title: "Broadcast sent", body: text, tone: "ok" });
        setTitle(""); setBody("");
        resolve(text);
      });
    });
  }

  return (
    <Wizard
      key={key}
      doneTitle="Broadcast sent"
      doneHint="It appears on staff boards and goes to parents on WhatsApp."
      renderDoneActions={() => <Button size="sm" onClick={() => setKey((k) => k + 1)}>Write another</Button>}
      steps={[
        {
          title: "Message",
          hint: "Write a short title and the message.",
          content: (
            <div className="grid gap-3">
              <Field label="Title *"><input className={INPUT} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} /></Field>
              <Field label="Message *"><textarea className="min-h-[110px] w-full rounded-sm border border-border bg-surface px-3 py-2 text-[13px] text-ink-950 outline-none focus:border-primary" value={body} onChange={(e) => setBody(e.target.value)} rows={4} /></Field>
            </div>
          ),
          validate: () => (title.trim().length < 3 ? "Title needs at least 3 characters." : body.trim().length < 5 ? "Write the message." : null),
          answers: [{ label: "Title", value: title }, { label: "Message", value: body }],
        },
        {
          title: "Audience",
          hint: "Who should receive it, and how urgent is it?",
          content: (
            <div className="grid gap-4">
              <fieldset>
                <legend className="text-[13px] font-semibold text-ink-950">Audience</legend>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {([["all", "Everyone"], ["staff", "Staff only"], ["guardians", "Parents only"]] as const).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAudience(v)}
                      aria-pressed={audience === v}
                      className={`min-h-[44px] rounded-pill px-4 text-[12.5px] font-semibold ${audience === v ? "bg-primary text-on-primary" : "border border-border bg-surface text-muted hover:text-ink-950"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[12px] text-muted">
                  {audience === "staff" ? "Delivered to every staff member's Today board." : audience === "guardians" ? "Delivered on WhatsApp to parents." : "Parents on WhatsApp, staff on their Today board."}
                </p>
              </fieldset>
              <fieldset>
                <legend className="text-[13px] font-semibold text-ink-950">Urgency</legend>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {([["update", "Update (digest)"], ["alert", "Alert (push + SMS)"]] as const).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setUrgency(v)}
                      aria-pressed={urgency === v}
                      className={`min-h-[44px] rounded-pill px-4 text-[12.5px] font-semibold ${urgency === v ? "bg-primary text-on-primary" : "border border-border bg-surface text-muted hover:text-ink-950"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          ),
          answers: [{ label: "Audience", value: audienceLabel }, { label: "Urgency", value: urgencyLabel }],
        },
      ]}
      onConfirm={submit}
    />
  );
}
