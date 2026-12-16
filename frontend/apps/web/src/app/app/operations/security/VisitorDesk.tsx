"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, CardHead, DataTable, StatusPill, Wizard } from "@mandela/ui";
import { notifyToast } from "@/components/ToastHost";
import { logVisitorAction, checkoutVisitorAction, type VisitorRow } from "@/lib/api";

const INPUT = "h-11 w-full rounded-sm border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-primary";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-ink-700">{label}</span>
      {children}
    </label>
  );
}

/** Visitor desk — sign a visitor in with a 3-step form, then check them out. */
export function VisitorDesk({ rows }: { rows: VisitorRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [visitor, setVisitor] = useState("");
  const [idNo, setIdNo] = useState("");
  const [phone, setPhone] = useState("");
  const [visiting, setVisiting] = useState("");
  const [purpose, setPurpose] = useState("");

  const say = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    notifyToast({ title: ok ? "Visitor desk" : "Not saved", body: text, tone: ok ? "ok" : "danger" });
  };

  const checkIn = async () => {
    const r = await logVisitorAction({
      visitor: visitor.trim(),
      visiting: visiting.trim(),
      idNo: idNo.trim() || undefined,
      phone: phone.trim() || undefined,
      purpose: purpose.trim() || undefined,
    });
    if (!r.ok) return { error: r.error ?? "Could not sign the visitor in" };
    const pass = r.data && typeof r.data === "object" && "pass" in r.data ? String((r.data as { pass: unknown }).pass) : "";
    const text = `${visitor.trim()} signed in${pass ? ` — gate pass ${pass}` : ""}.`;
    say(true, text);
    setVisitor(""); setIdNo(""); setPhone(""); setVisiting(""); setPurpose("");
    setFormKey((k) => k + 1);
    router.refresh();
    return pass ? `Gate pass ${pass} — hand it to the visitor.` : text;
  };

  const checkOut = (id: string, name: string) => {
    start(async () => {
      const r = await checkoutVisitorAction({ id });
      say(r.ok, r.ok ? `${name} checked out.` : (r.error ?? "Could not check out"));
      if (r.ok) router.refresh();
    });
  };

  return (
    <div className="grid gap-s4">
      {msg ? (
        <p role="status" className={`rounded-sm border px-3 py-2 text-[12.5px] font-semibold ${msg.ok ? "border-ok/30 bg-ok-bg text-ok" : "border-danger/30 bg-danger-bg text-danger"}`}>
          {msg.text}
        </p>
      ) : null}

      <Card className="min-w-0">
        <CardHead title="Visitor book" sub="Last 7 days — the record the county inspector asks for." />
        {rows.length === 0 ? (
          <p className="text-[13px] text-muted">No visitors yet this week. The first sign-in starts the book.</p>
        ) : (
          <DataTable
            columns={[
              { key: "visitor", title: "Visitor" },
              { key: "visiting", title: "Visiting" },
              { key: "pass", title: "Pass" },
              { key: "in", title: "In" },
              { key: "out", title: "" },
            ]}
            rows={rows.map((r) => ({
              visitor: (
                <div>
                  <p className="text-[13.5px] font-semibold text-ink-950">{r.visitor}</p>
                  {r.id_no ? <p className="text-[11.5px] text-muted">ID {r.id_no}</p> : null}
                </div>
              ),
              visiting: (
                <div>
                  <p className="text-[13px] text-ink-900">{r.visiting}</p>
                  {r.purpose ? <p className="text-[11.5px] text-muted">{r.purpose}</p> : null}
                </div>
              ),
              pass: r.pass_no ? <span className="font-mono text-[12px] text-ink-700">{r.pass_no}</span> : "—",
              in: new Date(r.time_in).toLocaleString("en-KE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
              out: r.time_out ? (
                <StatusPill tone="neutral">out</StatusPill>
              ) : (
                <Button variant="secondary" size="sm2" disabled={pending} onClick={() => checkOut(r.id, r.visitor)}>
                  Check out
                </Button>
              ),
            }))}
          />
        )}
      </Card>

      <Card>
        <CardHead title="Sign a visitor in" sub="Three short steps. The pass number prints on the sticker." />
        <Wizard
          key={formKey}
          doneTitle="Visitor signed in"
          doneHint="The visitor book and gate pass are updated."
          renderDoneActions={() => (
            <Button size="sm" onClick={() => setFormKey((k) => k + 1)}>Sign another visitor</Button>
          )}
          steps={[
            {
              title: "Visitor",
              hint: "Who is at the gate?",
              content: (
                <div className="grid gap-3">
                  <Field label="Full name *"><input className={INPUT} value={visitor} onChange={(e) => setVisitor(e.target.value)} maxLength={80} /></Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="ID number"><input className={INPUT} value={idNo} onChange={(e) => setIdNo(e.target.value)} maxLength={20} /></Field>
                    <Field label="Phone"><input className={INPUT} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} /></Field>
                  </div>
                </div>
              ),
              validate: () => (visitor.trim().length < 2 ? "Enter the visitor's full name." : null),
              answers: [{ label: "Visitor", value: visitor }, { label: "ID", value: idNo || "—" }, { label: "Phone", value: phone || "—" }],
            },
            {
              title: "Visit",
              hint: "Who are they seeing, and why?",
              content: (
                <div className="grid gap-3">
                  <Field label="Visiting *"><input className={INPUT} value={visiting} onChange={(e) => setVisiting(e.target.value)} placeholder="e.g. Grade 7 Blue · Amina" maxLength={120} /></Field>
                  <Field label="Purpose"><input className={INPUT} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="e.g. Pick up at 3pm" maxLength={200} /></Field>
                </div>
              ),
              validate: () => (!visiting.trim() ? "Say who the visitor is seeing." : null),
              answers: [{ label: "Visiting", value: visiting }, { label: "Purpose", value: purpose || "—" }],
            },
          ]}
          onConfirm={checkIn}
        />
      </Card>
    </div>
  );
}
