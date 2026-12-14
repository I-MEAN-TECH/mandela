import { requireSession, requireBootstrap, getLearner360, getClasses, getGuardians, getExamEntries } from "@/lib/api";
import { LearnerStatusToggle } from "../LearnerActions";
import { BackButton } from "@/components/BackButton";
import { GuardianRelationshipRow, LinkGuardianForm, ClassMoveForm } from "./Learner360Actions";
import { Card, CardHead, KpiCard, Money, SerifHeader, StatusPill } from "@mandela/ui";
import { redirect } from "next/navigation";
import Link from "next/link";

/**
 * Learner 360 (docs/MASTER-CHECKLIST.md ②) — one profile: identity,
 * guardians, the fee ledger (SAME math as Invoices ⑬), attendance
 * history, conduct summary and the sections they wear.
 */
export default async function Learner360Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");

  const data = await getLearner360(id);
  if (!data || "error" in data) {
    return (
      <div>
        <SerifHeader crumb="People / Learners" title={<>Learner not found.</>} sub="The record may have been withdrawn." />
        <p className="mt-s5 text-sm text-muted">
          <Link href="/app/people/learners" className="underline">Back to the roster</Link>
        </p>
      </div>
    );
  }
  const classes = await getClasses();
  const examEntriesRaw = await getExamEntries();
  const examEntries =
    examEntriesRaw && !("error" in examEntriesRaw) && examEntriesRaw.ok
      ? examEntriesRaw.rows.filter((r) => r.learner_id === id)
      : [];
  const canEdit = me.principal.role === "admin" || me.principal.role === "principal";
  const linkedIds = new Set(data.guardians.map((g) => g.id));
  const allGuardians = canEdit ? await getGuardians() : null;
  const guardianOptions =
    allGuardians && !("error" in allGuardians)
      ? allGuardians.guardians
          .filter((g) => !linkedIds.has(g.id))
          .map((g) => ({ id: g.id, label: `${g.full_name} · ${g.phone}` }))
      : [];

  const l = data.learner;
  const ledger = data.ledger;
  const att = data.attendance;

  return (
    <div className="flex flex-col gap-s6">
      <SerifHeader
        crumb="People / Learner 360"
        title={<>{l.name}</>}
        sub={`Adm ${l.admission_no}${l.upi ? ` · UPI ${l.upi}` : ""}${l.class_name ? ` · ${l.class_name}` : ""}${l.boarding ? " · boarder" : ""}`}
        actions={<BackButton href="/app/people/learners" />}
      />

      <div className="grid gap-s3h xl:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-s3h">
          <div className="grid grid-cols-2 gap-s3h xl:grid-cols-4">
            <KpiCard
              label="Attendance rate"
              value={`${att.rate.toFixed(0)}%`}
              note={`${att.present} present · ${att.absent} absent · ${att.late} late`}
              tone={att.rate < 85 ? "warn" : "ok"}
            />
            <KpiCard label="Merits" value={data.conduct.merits} tone="ok" note="recorded" />
            <KpiCard label="Demerits" value={data.conduct.demerits} tone={data.conduct.demerits > 0 ? "danger" : "neutral"} note="recorded" />
            <KpiCard
              label="Fee balance"
              value={ledger ? <Money cents={ledger.balance_cents} /> : "—"}
              note={ledger ? `billed ${Number(ledger.billed_cents) / 100} · paid ${Number(ledger.paid_cents) / 100}` : "no term ledger yet"}
              tone={ledger && Number(ledger.balance_cents) > 0 ? "warn" : "ok"}
            />
          </div>

          <Card>
            <CardHead title="Guardians" sub="The family entity — siblings share these rows. Edit the relationship, set who is primary, or unlink." />
            {data.guardians.length === 0 ? (
              <p className="p-s5 text-sm text-muted">No guardian linked yet. Import or admissions auto-links by phone.</p>
            ) : (
              <div className="flex flex-col divide-y divide-paper-200 px-s5 pb-s4">
                {data.guardians.map((g) => (
                  <div key={g.id} className="py-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-ink-950">
                        {g.full_name}
                        {g.is_primary ? <span className="ml-s2 text-[11px] text-ok">primary</span> : null}
                      </span>
                      <span className="font-mono text-[12px] text-muted">{g.phone}</span>
                    </div>
                    {me.principal.role === "admin" || me.principal.role === "principal" ? (
                      <div className="mt-1">
                        <GuardianRelationshipRow
                          learnerId={id}
                          guardianId={g.id}
                          guardianName={g.full_name}
                          relationship={g.relationship ?? "guardian"}
                          isPrimary={Boolean(g.is_primary)}
                        />
                      </div>
                    ) : (
                      <p className="text-[12px] text-muted">{g.relationship ?? "guardian"}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
            {canEdit ? (
              <div className="border-t border-paper-200 px-s5 py-s4">
                {guardianOptions.length > 0 ? (
                  <LinkGuardianForm learnerId={id} guardians={guardianOptions} />
                ) : (
                  <p className="text-[12px] text-muted">
                    Every guardian on file is already linked. Add a new guardian from Guardians &amp; Parents first.
                  </p>
                )}
              </div>
            ) : null}
          </Card>

          <Card>
            <CardHead
              title="Family"
              sub="Children who share a guardian with this learner — siblings come from the guardian phone."
            />
            {data.siblings.length === 0 ? (
              <p className="p-s5 text-sm text-muted">No sibling on this roll.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-paper-200 px-s5 pb-s4">
                {data.siblings.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <Link href={`/app/people/learners/${s.id}`} className="font-semibold text-ink-950 underline decoration-paper-300 underline-offset-4 hover:decoration-primary">
                      {s.name}
                    </Link>
                    <span className="text-[12px] text-muted">
                      <span className="font-mono">{s.admission_no}</span> · {s.class_name ?? "No class"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="grid gap-s3h lg:grid-cols-2">
            <Card>
              <CardHead title="Attendance" sub="Last 14 school days recorded for this learner." />
              {data.attendanceDays.length === 0 ? (
                <p className="p-s5 text-sm text-muted">No attendance recorded yet.</p>
              ) : (
                <ul className="flex flex-wrap gap-s2 px-s5 pb-s4">
                  {data.attendanceDays.map((d) => (
                    <li key={d.day} className="flex items-center gap-2 rounded-pill border border-paper-200 px-2.5 py-1 text-[12px]">
                      <span className="text-muted">{d.day.slice(5)}</span>
                      <StatusPill
                        tone={d.mark === "present" ? "ok" : d.mark === "absent" ? "danger" : d.mark === "late" ? "warn" : "neutral"}
                      >
                        {d.mark}
                      </StatusPill>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHead title="Conduct" sub="Merits and demerits from the Conduct & Welfare record." />
              {data.incidents.length === 0 ? (
                <p className="p-s5 text-sm text-muted">No conduct record yet.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-paper-200 px-s5 pb-s4">
                  {data.incidents.map((i) => (
                    <li key={i.id} className="py-2.5 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <StatusPill tone={i.kind === "merit" ? "ok" : "danger"}>{i.kind}</StatusPill>
                        <span className="text-[12px] text-muted">{i.occurred_on}</span>
                      </div>
                      <p className="mt-1 text-[13px] text-ink-900">{i.description}</p>
                      <p className="text-[11.5px] text-muted">
                        {i.category} · {i.points} pt
                        {i.recorded_by_name ? ` · ${i.recorded_by_name}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card>
            <CardHead title="Sections" sub="Every hat the learner wears beyond the classroom." />
            {data.sections.length === 0 ? (
              <p className="p-s5 text-sm text-muted">Not in any section yet.</p>
            ) : (
              <div className="flex flex-wrap gap-s2 px-s5 pb-s4">
                {data.sections.map((s) => (
                  <StatusPill key={s.name} tone="neutral">{s.name} · {s.kind}</StatusPill>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-s3h">
          <Card>
            <CardHead title="Exams" sub="Candidate numbers and exam entries for this learner." />
            {examEntries.length === 0 ? (
              <p className="p-s5 text-sm text-muted">
                No exam entry yet.{" "}
                <Link href="/app/academics/exams?tab=entries" className="underline">Register one</Link>.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-paper-200 px-s5 pb-s4">
                {examEntries.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-ink-950">{e.exam_name}</span>
                      <span className="text-[11.5px] text-muted">
                        {e.curriculum.toUpperCase()} · {e.exam_year}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block font-mono text-[12px] text-ink-950">{e.candidate_no ?? "no no."}</span>
                      <StatusPill tone={e.status === "entered" ? "ok" : e.status === "withdrawn" ? "danger" : "neutral"}>{e.status}</StatusPill>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHead title="Fees · this term" sub="Every charge on the ledger, with the consent state of each optional item." />
            {data.ledgerLines.length === 0 ? (
              <p className="p-s5 text-sm text-muted">No fee item billed this term.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-paper-200 px-s5 pb-s4">
                {data.ledgerLines.map((line) => (
                  <li key={line.name} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] text-ink-950">{line.name}</span>
                      <span className="text-[11.5px] text-muted">
                        {line.is_optional ? `optional · consent ${line.consent}` : "required"} · {line.source}
                      </span>
                    </span>
                    <Money cents={line.amount_cents} />
                  </li>
                ))}
              </ul>
            )}
            {ledger ? (
              <div className="border-t border-paper-200 px-s5 py-s4 text-[13px] text-ink-950">
                Billed <Money cents={ledger.billed_cents} /> · Paid <Money cents={ledger.paid_cents} /> · Balance{" "}
                <Money cents={ledger.balance_cents} />
              </div>
            ) : null}
          </Card>

          <Card>
            <CardHead title="Record" sub="Identity as data · hand the parent real paper" />
          <dl className="flex flex-col gap-s2 px-s5 pb-s5 text-sm">
            <Row k="Status" v={<StatusPill tone={l.status === "active" ? "ok" : "neutral"}>{l.status}</StatusPill>} />
            <Row k="Class" v={l.class_name ?? "—"} />
            <Row k="Gender" v={l.gender ?? "—"} />
            <Row k="Date of birth" v={l.dob ?? "—"} />
            <Row k="Boarding" v={l.boarding ? "Boarder" : "Day"} />
            <Row k="Admission no" v={<span className="font-mono text-xs">{l.admission_no}</span>} />
            <Row k="UPI" v={l.upi ? <span className="font-mono text-xs">{l.upi}</span> : <span className="text-warn">missing — blocks KEMIS entry</span>} />
          </dl>
          {me.principal.role === "admin" || me.principal.role === "principal" ? (
            <div className="border-t border-paper-200 px-s5 py-s4">
              <LearnerStatusToggle learnerId={id} name={l.name} status={l.status} />
            </div>
          ) : null}
          {me.principal.role === "admin" || me.principal.role === "principal" ? (
            <div className="border-t border-paper-200 px-s5 py-s4">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-500">Class moves · with history</p>
              <ClassMoveForm
                learnerId={id}
                classes={classes.classes.map((c) => ({ id: c.id, name: c.name }))}
                currentClassId={l.class_id ?? null}
              />
            </div>
          ) : null}
          <div className="flex flex-wrap gap-s2 border-t border-paper-200 px-s5 py-s4">
            <a
              href={`/print/report-card?learnerId=${id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center rounded-pill border border-paper-300 px-4 text-[12.5px] font-semibold text-pine-700 hover:border-pine-300"
            >
              Report card (A4)
            </a>
            <a
              href={`/print/statement?learnerId=${id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center rounded-pill border border-paper-300 px-4 text-[12.5px] font-semibold text-pine-700 hover:border-pine-300"
            >
              Fee statement (A4)
            </a>
            {/* C13 — server PDFs: real bytes for email/archive, same session law. */}
            <a
              href={`/api/pdf?kind=report-card&learnerId=${id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center rounded-pill border border-paper-300 px-4 text-[12.5px] font-semibold text-pine-700 hover:border-pine-300"
            >
              Report card PDF
            </a>
            <a
              href={`/api/pdf?kind=statement&learnerId=${id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center rounded-pill border border-paper-300 px-4 text-[12.5px] font-semibold text-pine-700 hover:border-pine-300"
            >
              Statement PDF
            </a>
          </div>
        </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-[12px] uppercase tracking-wide text-muted">{k}</dt>
      <dd className="text-[13.5px] text-ink-950">{v}</dd>
    </div>
  );
}
