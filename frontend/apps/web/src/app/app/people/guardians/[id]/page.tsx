import { requireSession, requireBootstrap, getGuardianDetail, getLearners } from "@/lib/api";
import { BackButton } from "@/components/BackButton";
import { Card, CardHead, KpiCard, Money, SerifHeader, StatusPill } from "@mandela/ui";
import { redirect } from "next/navigation";
import Link from "next/link";
import { GuardianStatusToggle, LinkChildForm, UnlinkChildButton } from "./GuardianActions";

/**
 * Guardian 360 — one family contact: every child they hold, the term ledger
 * across those children, attendance, and the recorded WhatsApp consent.
 */
export default async function GuardianProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  if (!(me.principal.role === "admin" || me.principal.role === "principal")) redirect("/app/people");

  const data = await getGuardianDetail(id);
  if (!data || "error" in data) {
    return (
      <div>
        <SerifHeader crumb="People / Guardians & Parents" title={<>Guardian not found.</>} sub="The record may have been removed." />
        <p className="mt-s5 text-sm text-muted">
          <Link href="/app/people/guardians" className="underline">
            Back to the register
          </Link>
        </p>
      </div>
    );
  }

  const g = data.guardian;
  const linked = new Set(data.children.map((c) => c.id));
  const allLearners = await getLearners(5000);
  const options = allLearners.learners
    .filter((l) => !linked.has(l.id))
    .map((l) => ({ id: l.id, name: `${l.name} · ${l.admission_no}`, class: l.class, stream: l.stream ?? null }));

  return (
    <div className="flex flex-col gap-s6">
      <SerifHeader
        crumb="People / Guardian profile"
        title={<>{g.full_name}</>}
        sub={`${g.relationship} · ${g.phone}${g.email ? ` · ${g.email}` : ""}`}
        actions={<BackButton href="/app/people/guardians" />}
      />

      <div className="grid gap-s3h xl:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-s3h">
          <div className="grid grid-cols-2 gap-s3h xl:grid-cols-4">
            <KpiCard
              label="Children"
              value={data.children.length}
              note={data.children.length === 1 ? "one learner linked" : "learners linked"}
              tone={data.children.length === 0 ? "warn" : "ok"}
            />
            <KpiCard
              label="Fee balance"
              value={<Money cents={data.totals.balance_cents} />}
              note={data.term ? `${data.term} · billed ${Number(data.totals.billed_cents) / 100}` : "no term ledger yet"}
              tone={Number(data.totals.balance_cents) > 0 ? "warn" : "ok"}
            />
            <KpiCard
              label="Attendance"
              value={data.totals.attendance_rate === null ? "—" : `${data.totals.attendance_rate}%`}
              note="average across children"
              tone={data.totals.attendance_rate !== null && data.totals.attendance_rate < 85 ? "warn" : "ok"}
            />
            <KpiCard
              label="WhatsApp"
              value={g.wa_opt_in ? "Opted in" : "No"}
              note={g.wa_opt_in ? (g.wa_opt_in_at ? `since ${g.wa_opt_in_at.slice(0, 10)}` : "consent recorded") : "use SMS or a call"}
              tone={g.wa_opt_in ? "ok" : "warn"}
            />
          </div>

          <Card>
            <CardHead
              title="Children"
              sub="Every learner this guardian holds. Siblings share one family row."
            />
            {data.children.length === 0 ? (
              <p className="p-s5 text-sm text-muted">No learner linked yet. Link one below, or link from the learner profile.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-paper-200 px-s5 pb-s4">
                {data.children.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <span className="min-w-0">
                      <Link
                        href={`/app/people/learners/${c.id}`}
                        className="block truncate font-semibold text-ink-950 underline decoration-paper-300 underline-offset-4 hover:decoration-primary"
                      >
                        {c.name}
                      </Link>
                      <span className="text-[11.5px] text-muted">
                        <span className="font-mono">{c.admission_no}</span> · {c.class_name ?? "No class"} ·{" "}
                        {c.attendance_rate === null ? "no attendance" : `${c.attendance_rate}% present`}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="text-[12.5px] text-ink-700">
                        {Number(c.balance_cents) > 0 ? (
                          <>
                            owes <Money cents={c.balance_cents} />
                          </>
                        ) : (
                          <span className="text-ok">cleared</span>
                        )}
                      </span>
                      <StatusPill tone={c.status === "active" ? "ok" : "neutral"}>{c.status}</StatusPill>
                      <UnlinkChildButton guardianId={g.id} learnerId={c.id} learnerName={c.name} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-paper-200 px-s5 py-s4">
              {options.length > 0 ? (
                <LinkChildForm guardianId={g.id} learners={options} />
              ) : (
                <p className="text-[12px] text-muted">Every learner on the roll is already linked.</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHead title="Contact" sub="How the school reaches this family." />
            <dl className="flex flex-col gap-s2 px-s5 pb-s5 text-sm">
              <Row k="Phone" v={<span className="font-mono text-xs">{g.phone}</span>} />
              <Row k="Email" v={g.email ?? "—"} />
              <Row k="Relationship" v={<span className="capitalize">{g.relationship}</span>} />
              <Row k="SMS fallback" v={g.sms_fallback ? "On" : "Off"} />
              <Row k="National ID" v={g.national_id ?? "—"} />
              <Row k="Occupation" v={g.occupation ?? "—"} />
              <Row k="Town / county" v={g.town ?? "—"} />
              <Row k="Postal address" v={g.postal_address ?? "—"} />
              <Row k="Office note" v={g.notes || "—"} />
              <Row
                k="Parent portal"
                v={g.has_login ? <StatusPill tone="ok">activated</StatusPill> : <StatusPill tone="neutral">not activated</StatusPill>}
              />
            </dl>
          </Card>

          <Card>
            <CardHead title="Consent" sub="WhatsApp consent is recorded, not assumed. Every message obeys it." />
            <dl className="flex flex-col gap-s2 px-s5 pb-s5 text-sm">
              <Row
                k="WhatsApp opt-in"
                v={g.wa_opt_in ? <StatusPill tone="ok">opted in</StatusPill> : <StatusPill tone="neutral">no</StatusPill>}
              />
              <Row k="Opted in at" v={g.wa_opt_in_at ? g.wa_opt_in_at.slice(0, 10) : "—"} />
              <Row k="SMS fallback" v={g.sms_fallback ? "On — used when WhatsApp fails" : "Off"} />
            </dl>
            <div className="flex flex-wrap gap-s2 border-t border-paper-200 px-s5 py-s4">
              <Link
                href="/app/talk"
                className="inline-flex h-9 items-center rounded-pill border border-paper-300 px-4 text-[12.5px] font-semibold text-ok hover:border-primary"
              >
                Talk
              </Link>
              <Link
                href="/app/money"
                className="inline-flex h-9 items-center rounded-pill border border-paper-300 px-4 text-[12.5px] font-semibold text-ok hover:border-primary"
              >
                Finances
              </Link>
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-s3h">
          <Card>
            <CardHead title="Record" sub="Identity as data." />
            <dl className="flex flex-col gap-s2 px-s5 pb-s5 text-sm">
              <Row k="Status" v={<StatusPill tone={g.active ? "ok" : "neutral"}>{g.active ? "active" : "inactive"}</StatusPill>} />
              <Row k="Relationship" v={<span className="capitalize">{g.relationship}</span>} />
              <Row k="On the register since" v={g.created_at.slice(0, 10)} />
              <Row k="Guardian ID" v={<span className="font-mono text-xs">{g.id.slice(0, 8)}</span>} />
            </dl>
            <div className="border-t border-paper-200 px-s5 py-s4">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-500">Status</p>
              <GuardianStatusToggle guardianId={g.id} name={g.full_name} active={g.active} />
            </div>
            <div className="flex flex-wrap gap-s2 border-t border-paper-200 px-s5 py-s4">
              <Link
                href="/app/people/guardians"
                className="inline-flex h-9 items-center rounded-pill border border-paper-300 px-4 text-[12.5px] font-semibold text-ok hover:border-primary"
              >
                Edit in the register
              </Link>
              <Link
                href="/app/people/guardians"
                className="inline-flex h-9 items-center rounded-pill border border-paper-300 px-4 text-[12.5px] font-semibold text-ok hover:border-primary"
              >
                Back to the register
              </Link>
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
