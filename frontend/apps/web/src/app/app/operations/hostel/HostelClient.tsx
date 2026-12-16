"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, CardHead, EmptyState, SelectMenu, StatusPill, Wizard } from "@mandela/ui";
import { FilteredLearnerSelect, type LearnerOption } from "@/components/FilteredLearnerSelect";
import { notifyToast } from "@/components/ToastHost";
import {
  upsertDormAction, allocateDormAction, requestExeatAction, decideExeatAction, rollcallDormAction,
  type HostelData,
} from "@/lib/api";

const INPUT = "h-11 w-full rounded-sm border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-primary";
const KIND_OPTIONS = [
  { value: "girls", label: "Girls" },
  { value: "boys", label: "Boys" },
  { value: "mixed", label: "Mixed" },
];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-ink-700">{label}</span>
      {children}
    </label>
  );
}

/** Hostel desk — dorms, bed allocation, real night roll-call, and exeat passes. */
export function HostelClient({
  dorms,
  exeat,
  lastRollcall,
  learners,
}: {
  dorms: HostelData["dorms"];
  exeat: HostelData["exeat"];
  lastRollcall: HostelData["last_rollcall"];
  learners: LearnerOption[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Dorm wizard
  const [dormKey, setDormKey] = useState(0);
  const [dormName, setDormName] = useState("");
  const [dormKind, setDormKind] = useState("girls");
  const [dormCap, setDormCap] = useState("20");

  // Allocation wizard
  const [allocKey, setAllocKey] = useState(0);
  const [allocDorm, setAllocDorm] = useState("");
  const [allocLearner, setAllocLearner] = useState("");
  const [bed, setBed] = useState("");

  // Exeat wizard
  const [exKey, setExKey] = useState(0);
  const [exLearner, setExLearner] = useState("");
  const [exReason, setExReason] = useState("");

  // Roll-call
  const [rcDorm, setRcDorm] = useState(dorms[0]?.id ?? "");
  const [absent, setAbsent] = useState<Set<string>>(new Set());
  const rcDormRow = dorms.find((d) => d.id === rcDorm);
  const rcLearners = useMemo(() => rcDormRow?.learners ?? [], [rcDormRow]);

  const say = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    notifyToast({ title: ok ? "Saved" : "Not saved", body: text, tone: ok ? "ok" : "danger" });
  };

  const saveDorm = async () => {
    const r = await upsertDormAction({ name: dormName.trim(), kind: dormKind, capacity: Number(dormCap) || 0 });
    if (!r.ok) return { error: r.error ?? "Could not save the dorm" };
    say(true, `${dormName.trim()} saved.`);
    setDormName(""); setDormCap("20"); setDormKey((k) => k + 1);
    router.refresh();
    return `${dormName.trim()} is ready for bed allocation.`;
  };

  const allocate = async () => {
    const r = await allocateDormAction({ dormId: allocDorm, learnerId: allocLearner, bedLabel: bed.trim() || null });
    if (!r.ok) return { error: r.error ?? "Could not allocate the bed" };
    const name = learners.find((l) => l.id === allocLearner)?.name ?? "Learner";
    const dorm = dorms.find((d) => d.id === allocDorm)?.name ?? "dorm";
    say(true, `${name} allocated to ${dorm}.`);
    setAllocLearner(""); setBed(""); setAllocKey((k) => k + 1);
    router.refresh();
    return `${name} is now a boarder in ${dorm}${bed.trim() ? `, bed ${bed.trim()}` : ""}.`;
  };

  const requestExeat = async () => {
    const r = await requestExeatAction({ learnerId: exLearner, reason: exReason.trim() });
    if (!r.ok) return { error: r.error ?? "Could not request the exeat" };
    say(true, "Exeat requested — waiting for approval.");
    setExLearner(""); setExReason(""); setExKey((k) => k + 1);
    router.refresh();
    return "Exeat request sent to leadership for approval.";
  };

  const decide = (id: string, decision: "approved" | "denied", out = false, returned = false) => {
    start(async () => {
      const r = await decideExeatAction({ id, decision, out, returned });
      say(r.ok, r.ok ? `Exeat ${out ? "signed out" : returned ? "signed back in" : decision}.` : (r.error ?? "Failed"));
      if (r.ok) router.refresh();
    });
  };

  const submitRollcall = () => {
    if (!rcDorm) return say(false, "Pick a dorm first.");
    if (rcLearners.length === 0) return say(false, "This dorm has no allocated learners yet.");
    const absentIds = [...absent];
    const presentIds = rcLearners.map((l) => l.id).filter((id) => !absent.has(id));
    start(async () => {
      const r = await rollcallDormAction({ dormId: rcDorm, present: presentIds, absent: absentIds });
      if (!r.ok) return say(false, r.error ?? "Roll-call failed");
      say(true, `${rcDormRow?.name}: ${presentIds.length} present, ${absentIds.length} absent.`);
      setAbsent(new Set());
      router.refresh();
    });
  };

  return (
    <div className="grid gap-s4">
      {msg ? (
        <p role="status" className={`rounded-sm border px-3 py-2 text-[12.5px] font-semibold ${msg.ok ? "border-ok/30 bg-ok-bg text-ok" : "border-danger/30 bg-danger-bg text-danger"}`}>
          {msg.text}
        </p>
      ) : null}

      <div className="grid gap-s4 xl:grid-cols-2">
        <Card>
          <CardHead title="Dorms" sub="Capacity and occupancy, live." />
          {dorms.length === 0 ? (
            <EmptyState title="No dorms yet" body="Add the first dorm below to start allocating beds." />
          ) : (
            <div className="flex flex-col divide-y divide-border">
              {dorms.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span>
                    <span className="font-semibold text-ink-950">{d.name}</span>
                    <span className="ml-2 text-xs text-muted">{d.kind} · parent: {d.dorm_parent_name ?? "—"}</span>
                  </span>
                  <StatusPill tone={d.occupied >= d.capacity ? "danger" : "neutral"}>{d.occupied}/{d.capacity} beds</StatusPill>
                </div>
              ))}
            </div>
          )}
          <div className="mt-s3 border-t border-border pt-s3">
            <Wizard
              key={dormKey}
              doneTitle="Dorm saved"
              doneHint="You can allocate boarders now."
              steps={[
                {
                  title: "Dorm",
                  hint: "Name the dorm and choose who lives there.",
                  content: (
                    <div className="grid gap-3">
                      <Field label="Dorm name *"><input className={INPUT} value={dormName} onChange={(e) => setDormName(e.target.value)} placeholder="e.g. Kilimani House" /></Field>
                      <Field label="Kind">
                        <SelectMenu value={dormKind} onChange={setDormKind} options={KIND_OPTIONS} ariaLabel="Dorm kind" />
                      </Field>
                    </div>
                  ),
                  validate: () => (dormName.trim().length < 2 ? "Dorm name needs at least 2 characters." : null),
                  answers: [{ label: "Dorm", value: dormName }, { label: "Kind", value: dormKind }],
                },
                {
                  title: "Capacity",
                  hint: "How many beds does the dorm have?",
                  content: (
                    <Field label="Beds *"><input type="number" min={0} max={500} className={INPUT} value={dormCap} onChange={(e) => setDormCap(e.target.value)} /></Field>
                  ),
                  validate: () => (!Number.isFinite(Number(dormCap)) || Number(dormCap) < 0 ? "Enter a valid bed count." : null),
                  answers: [{ label: "Beds", value: dormCap }],
                },
              ]}
              onConfirm={saveDorm}
            />
          </div>
        </Card>

        <Card>
          <CardHead title="Allocate a boarder" sub="Marks the learner as boarding and assigns a bed." />
          <Wizard
            key={allocKey}
            doneTitle="Boarder allocated"
            doneHint="The learner is marked as boarding."
            steps={[
              {
                title: "Dorm & bed",
                hint: "Choose the dorm and bed label.",
                content: (
                  <div className="grid gap-3">
                    <Field label="Dorm *">
                      <SelectMenu
                        value={allocDorm}
                        onChange={setAllocDorm}
                        options={dorms.map((d) => ({ value: d.id, label: `${d.name} (${d.occupied}/${d.capacity})` }))}
                        ariaLabel="Dorm"
                        placeholder="Choose dorm"
                      />
                    </Field>
                    <Field label="Bed label"><input className={INPUT} value={bed} onChange={(e) => setBed(e.target.value)} placeholder="e.g. A-12" /></Field>
                  </div>
                ),
                validate: () => (!allocDorm ? "Choose a dorm." : null),
                answers: [
                  { label: "Dorm", value: dorms.find((d) => d.id === allocDorm)?.name ?? "—" },
                  { label: "Bed", value: bed || "Not set" },
                ],
              },
              {
                title: "Learner",
                hint: "Filter by class and stream, then pick the learner.",
                content: (
                  <FilteredLearnerSelect learners={learners} value={allocLearner} onChange={setAllocLearner} placeholder="Choose learner" size="touch" />
                ),
                validate: () => (!allocLearner ? "Choose a learner." : null),
                answers: [{ label: "Learner", value: learners.find((l) => l.id === allocLearner)?.name ?? "—" }],
              },
            ]}
            onConfirm={allocate}
          />
        </Card>
      </div>

      <Card>
        <CardHead
          title="Night roll-call"
          sub="Tick who is absent. Everyone else in the dorm is marked present."
          action={
            lastRollcall[0] ? (
              <StatusPill tone="neutral">Last: {lastRollcall[0].present}/{lastRollcall[0].total} present</StatusPill>
            ) : null
          }
        />
        <div className="grid gap-3">
          <SelectMenu
            value={rcDorm}
            onChange={(v) => { setRcDorm(v); setAbsent(new Set()); }}
            options={dorms.map((d) => ({ value: d.id, label: `${d.name} · ${d.learners.length} allocated` }))}
            ariaLabel="Roll-call dorm"
            placeholder="Choose dorm"
          />
          {rcLearners.length === 0 ? (
            <p className="text-[12.5px] text-muted">No learners are allocated to this dorm yet.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm2" onClick={() => setAbsent(new Set())} disabled={pending}>All present</Button>
                <span className="text-[12px] text-muted">{rcLearners.length - absent.size} present · {absent.size} absent</span>
              </div>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {rcLearners.map((l) => {
                  const isAbsent = absent.has(l.id);
                  return (
                    <li key={l.id}>
                      <button
                        type="button"
                        aria-pressed={isAbsent}
                        onClick={() => {
                          setAbsent((prev) => {
                            const next = new Set(prev);
                            if (next.has(l.id)) next.delete(l.id); else next.add(l.id);
                            return next;
                          });
                        }}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-sm border px-3 py-2 text-left text-[13px] font-semibold transition-colors ${isAbsent ? "border-danger bg-danger-bg text-danger" : "border-border bg-paper-50 text-ink-950 hover:bg-paper-100"}`}
                      >
                        <span className="truncate">{l.name}</span>
                        <span className="text-[11px]">{isAbsent ? "Absent" : "Present"}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div>
                <Button variant="primary" disabled={pending || !rcDorm} onClick={submitRollcall}>
                  {pending ? "Saving…" : "Save roll-call"}
                </Button>
              </div>
            </>
          )}
        </div>
      </Card>

      <Card>
        <CardHead title="Exeat passes" sub="Request a pass; leadership approves; the gate signs out and back in." />
        <div className="mb-s3 border-b border-border pb-s3">
          <Wizard
            key={exKey}
            doneTitle="Exeat requested"
            doneHint="Leadership will approve or deny it."
            steps={[
              {
                title: "Learner",
                hint: "Who needs to leave the school?",
                content: <FilteredLearnerSelect learners={learners} value={exLearner} onChange={setExLearner} placeholder="Choose learner" size="touch" />,
                validate: () => (!exLearner ? "Choose a learner." : null),
                answers: [{ label: "Learner", value: learners.find((l) => l.id === exLearner)?.name ?? "—" }],
              },
              {
                title: "Reason",
                hint: "Say why the learner is leaving.",
                content: <Field label="Reason *"><textarea className="min-h-[90px] w-full rounded-sm border border-border bg-surface px-3 py-2 text-[13px] text-ink-950 outline-none focus:border-primary" value={exReason} onChange={(e) => setExReason(e.target.value)} placeholder="e.g. Hospital appointment" /></Field>,
                validate: () => (exReason.trim().length < 3 ? "Give a short reason." : null),
                answers: [{ label: "Reason", value: exReason }],
              },
            ]}
            onConfirm={requestExeat}
          />
        </div>
        {exeat.length === 0 ? (
          <p className="text-sm text-muted">No exeat passes yet.</p>
        ) : (
          <div className="flex flex-col divide-y divide-border">
            {exeat.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                <StatusPill tone={e.state === "requested" ? "warn" : e.state === "denied" ? "danger" : e.state === "returned" ? "neutral" : "ok"}>{e.state}</StatusPill>
                <span className="font-semibold text-ink-950">{e.learner}</span>
                <span className="text-muted">{e.dorm ? `· ${e.dorm}` : ""} · {e.reason}</span>
                {e.state === "requested" ? (
                  <span className="ml-auto flex gap-1.5">
                    <Button size="sm2" disabled={pending} onClick={() => decide(e.id, "approved")}>Approve</Button>
                    <Button size="sm2" variant="ghost" disabled={pending} onClick={() => decide(e.id, "denied")}>Deny</Button>
                  </span>
                ) : e.state === "approved" ? (
                  <Button size="sm2" className="ml-auto" disabled={pending} onClick={() => decide(e.id, "approved", true)}>Sign out</Button>
                ) : e.state === "out" ? (
                  <Button size="sm2" className="ml-auto" disabled={pending} onClick={() => decide(e.id, "approved", false, true)}>Sign back in</Button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
