"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Contact, MessageCircle, UserPlus, Users } from "lucide-react";
import { Button, Card, CardHead } from "@mandela/ui";
import { enrollGuardianAction, type GuardianEnrolInput } from "@/lib/api";
import { notifyToast } from "@/components/ToastHost";

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 placeholder:text-ink-400 outline-none focus:border-ink-950";
const LABEL_CLS = "mb-1 block text-[12px] font-semibold text-ink-700";

function kePhone(raw: string): boolean {
  const d = raw.replace(/[^\d]/g, "");
  return /^(?:254|0)?[17]\d{8}$/.test(d);
}

type Child = { id: string; name: string; admission_no: string; class: string | null; stream?: string | null };

type Form = {
  fullName: string;
  relationship: "mother" | "father" | "guardian";
  phone: string;
  email: string;
  nationalId: string;
  occupation: string;
  town: string;
  postalAddress: string;
  waOptIn: boolean;
  smsFallback: boolean;
  notes: string;
};

const EMPTY: Form = {
  fullName: "",
  relationship: "mother",
  phone: "",
  email: "",
  nationalId: "",
  occupation: "",
  town: "",
  postalAddress: "",
  waOptIn: true,
  smsFallback: true,
  notes: "",
};

const STEPS = [
  { n: 1, label: "1. Parent & contact", icon: <Contact size={13} /> },
  { n: 2, label: "2. Children", icon: <Users size={13} /> },
  { n: 3, label: "3. Consent & finish", icon: <MessageCircle size={13} /> },
] as const;

/**
 * One parent enrolment form. Collects the person and contact, the learners they
 * hold and the recorded consent in three steps, then writes the guardian row,
 * the family links and the audit entry in one save.
 */
export function GuardianEnrollWizard({
  learners,
  onClose,
  onSaved,
}: {
  learners: Child[];
  onClose: () => void;
  onSaved: (text: string, newId?: string) => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState<Form>(EMPTY);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [primaryId, setPrimaryId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [streamFilter, setStreamFilter] = useState("");

  const classNames = useMemo(
    () => [...new Set(learners.map((l) => l.class).filter((c): c is string => Boolean(c)))].sort(),
    [learners],
  );
  const streamNames = useMemo(
    () => [...new Set(learners
      .filter((l) => !classFilter || l.class === classFilter)
      .map((l) => l.stream)
      .filter((s): s is string => Boolean(s)))].sort(),
    [learners, classFilter],
  );

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setF((prev) => ({ ...prev, [key]: value }));
  }

  const matches = useMemo(() => {
    const term = q.trim().toLowerCase();
    return learners.filter((l) => {
      if (classFilter && l.class !== classFilter) return false;
      if (streamFilter && l.stream !== streamFilter) return false;
      if (term && !`${l.name} ${l.admission_no} ${l.class ?? ""} ${l.stream ?? ""}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [learners, q, classFilter, streamFilter]);

  function toggleChild(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        if (primaryId === id) setPrimaryId(null);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function validateStep1(): string | null {
    if (f.fullName.trim().length < 3) return "Full name is required (3+ letters).";
    if (!kePhone(f.phone)) return "Enter a Kenyan phone number — 07…, 01… or +2547….";
    if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) {
      return "Email must look like name@example.com, or leave it blank.";
    }
    return null;
  }

  function save() {
    setErr(null);
    const e1 = validateStep1();
    if (e1) {
      setStep(1);
      return setErr(e1);
    }
    const payload: GuardianEnrolInput = {
      fullName: f.fullName.trim(),
      phone: f.phone.trim(),
      email: f.email.trim() || undefined,
      relationship: f.relationship,
      nationalId: f.nationalId.trim() || undefined,
      occupation: f.occupation.trim() || undefined,
      town: f.town.trim() || undefined,
      postalAddress: f.postalAddress.trim() || undefined,
      notes: f.notes.trim() || undefined,
      waOptIn: f.waOptIn,
      smsFallback: f.smsFallback,
      children: [...picked].map((id) => ({ learnerId: id, isPrimary: id === primaryId })),
    };
    start(async () => {
      const res = await enrollGuardianAction(payload);
      if (!res.ok) {
        setErr(res.error ?? "Could not add the parent.");
        return;
      }
      const linked = payload.children.length;
      onSaved(
        `${payload.fullName} added${linked ? ` · linked to ${linked} learner${linked === 1 ? "" : "s"}` : " · no child linked yet"}.`,
        res.data && typeof res.data === "object" ? (res.data as { id?: string }).id : undefined,
      );
    });
  }

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add a parent"
    >
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-[680px] overflow-y-auto rounded-[16px] border border-border bg-surface p-4 shadow-2 sm:max-h-[calc(100dvh-2rem)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="microlabel">Parent enrolment · Step {step} of 3</p>
            <p className="font-display text-xl font-bold text-ink-950">Add a parent or guardian</p>
            <p className="text-[12px] text-muted">
              One form for the person, the children they hold and the consent on file. Writes the
              guardian register, the family links and the audit trail in one save.
            </p>
          </div>
          <Button className="min-h-[36px] sm:min-h-[32px]" variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-[12px] border border-border bg-paper-50 p-1">
          {STEPS.map((s) => (
            <button
              key={s.n}
              type="button"
              onClick={() => {
                if (s.n > 1) {
                  const e1 = validateStep1();
                  if (e1) {
                    setStep(1);
                    return setErr(e1);
                  }
                }
                setErr(null);
                setStep(s.n);
              }}
              className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-[9px] px-2 text-[11.5px] font-semibold transition-colors ${
                step === s.n ? "bg-primary text-white" : "text-ink-600 hover:bg-surface"
              }`}
            >
              {s.icon}
              <span className="truncate">{s.label}</span>
            </button>
          ))}
        </div>

        <form
          className="mt-4 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (step === 1) {
              const e1 = validateStep1();
              if (e1) return setErr(e1);
              setErr(null);
              return setStep(2);
            }
            if (step === 2) return setStep(3);
            save();
          }}
          noValidate
        >
          {step === 1 ? (
            <>
              <div>
                <label className={LABEL_CLS} htmlFor="gf-name">
                  Full name *
                </label>
                <input id="gf-name" value={f.fullName} onChange={(e) => set("fullName", e.target.value)} className={INPUT_CLS} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS} htmlFor="gf-phone">
                    Phone * <span className="font-normal text-muted">(WhatsApp identity)</span>
                  </label>
                  <input
                    id="gf-phone"
                    type="tel"
                    value={f.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="0712 345 678"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS} htmlFor="gf-email">
                    Email <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    id="gf-email"
                    type="email"
                    value={f.email}
                    onChange={(e) => set("email", e.target.value)}
                    placeholder="jane@gmail.com"
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLS} htmlFor="gf-rel">
                  Relationship to the child
                </label>
                <select
                  id="gf-rel"
                  value={f.relationship}
                  onChange={(e) => set("relationship", e.target.value as Form["relationship"])}
                  className={INPUT_CLS}
                >
                  <option value="mother">Mother</option>
                  <option value="father">Father</option>
                  <option value="guardian">Guardian</option>
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS} htmlFor="gf-nid">
                    National ID <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    id="gf-nid"
                    value={f.nationalId}
                    onChange={(e) => set("nationalId", e.target.value)}
                    className={`${INPUT_CLS} font-mono`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS} htmlFor="gf-job">
                    Occupation <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    id="gf-job"
                    value={f.occupation}
                    onChange={(e) => set("occupation", e.target.value)}
                    placeholder="e.g. Trader"
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLS} htmlFor="gf-town">
                    Town / county
                  </label>
                  <input
                    id="gf-town"
                    value={f.town}
                    onChange={(e) => set("town", e.target.value)}
                    placeholder="e.g. Nairobi"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS} htmlFor="gf-postal">
                    Postal address <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    id="gf-postal"
                    value={f.postalAddress}
                    onChange={(e) => set("postalAddress", e.target.value)}
                    placeholder="P.O. Box 1234-00100"
                    className={INPUT_CLS}
                  />
                </div>
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12.5px] text-muted">
                  {picked.size} selected · siblings share one family row. You can link more later from the profile.
                </p>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search learner or adm no…"
                    aria-label="Search learners"
                    className="h-9 min-w-[150px] flex-1 rounded-[10px] border border-border bg-surface px-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
                  />
                  <select
                    value={classFilter}
                    onChange={(e) => { setClassFilter(e.target.value); setStreamFilter(""); }}
                    aria-label="Filter by class"
                    className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950"
                  >
                    <option value="">All classes</option>
                    {classNames.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select
                    value={streamFilter}
                    onChange={(e) => setStreamFilter(e.target.value)}
                    disabled={streamNames.length === 0}
                    aria-label="Filter by stream"
                    className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950 disabled:opacity-60"
                  >
                    <option value="">{streamNames.length ? "All streams" : "No streams"}</option>
                    {streamNames.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div className="max-h-[46vh] overflow-y-auto rounded-[12px] border border-border">
                {matches.length === 0 ? (
                  <p className="p-4 text-[12.5px] text-muted">No learner matches these filters.</p>
                ) : (
                  <ul className="divide-y divide-paper-200">
                    {matches.map((l) => {
                      const on = picked.has(l.id);
                      return (
                        <li key={l.id} className={`flex items-center justify-between gap-2 px-3 py-2 ${on ? "bg-paper-50" : ""}`}>
                          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={on}
                              onChange={() => toggleChild(l.id)}
                              className="h-4 w-4 accent-primary"
                            />
                            <span className="min-w-0">
                              <span className="block truncate text-[13px] font-semibold text-ink-950">{l.name}</span>
                              <span className="text-[11.5px] text-muted">
                                <span className="font-mono">{l.admission_no}</span> · {l.class ?? "No class"}{l.stream ? ` · ${l.stream}` : ""}
                              </span>
                            </span>
                          </label>
                          {on ? (
                            <label className="flex items-center gap-1.5 whitespace-nowrap text-[11.5px] text-ink-600">
                              <input
                                type="radio"
                                name="primary-child"
                                checked={primaryId === l.id}
                                onChange={() => setPrimaryId(l.id)}
                                className="h-3.5 w-3.5 accent-primary"
                              />
                              primary
                            </label>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              <p className="text-[11.5px] text-muted">
                The primary child gets first contact for fees and attendance. One primary per family is enough.
              </p>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <div className="grid gap-2.5 rounded-[12px] border border-border bg-paper-50 p-3">
                <p className="microlabel">Consent on file</p>
                <label className="flex items-start gap-2 text-[13px] text-ink-700">
                  <input
                    type="checkbox"
                    checked={f.waOptIn}
                    onChange={(e) => set("waOptIn", e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <span>
                    Opted into WhatsApp announcements
                    <span className="block text-[11.5px] text-muted">
                      Record only. No message leaves until Talk or Finance sends one.
                    </span>
                  </span>
                </label>
                <label className="flex items-start gap-2 text-[13px] text-ink-700">
                  <input
                    type="checkbox"
                    checked={f.smsFallback}
                    onChange={(e) => set("smsFallback", e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <span>
                    Send an SMS when WhatsApp fails
                    <span className="block text-[11.5px] text-muted">Keeps the family reachable without data.</span>
                  </span>
                </label>
              </div>

              <div>
                <label className={LABEL_CLS} htmlFor="gf-notes">
                  Office note <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="gf-notes"
                  value={f.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  placeholder="e.g. prefers calls after 6pm"
                  className={INPUT_CLS}
                />
              </div>

              <div className="rounded-[12px] border border-border bg-paper-50 p-3 text-[12.5px] text-ink-700">
                <p className="font-semibold text-ink-950">Ready to add</p>
                <p className="mt-1">
                  <strong>{f.fullName.trim() || "—"}</strong> · {f.relationship} · {f.phone.trim() || "no phone"}
                  {f.email.trim() ? ` · ${f.email.trim()}` : ""}
                </p>
                <p className="mt-0.5 text-muted">
                  {picked.size === 0
                    ? "No child linked yet"
                    : `${picked.size} child${picked.size === 1 ? "" : "ren"} linked${
                        primaryId ? " · primary set" : " · no primary"
                      }`}
                  {f.waOptIn ? " · WhatsApp opted in" : " · no WhatsApp"}
                </p>
              </div>
            </>
          ) : null}

          {err ? (
            <p className="text-[12.5px] font-semibold text-danger" role="alert">
              {err}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <div>
              {step > 1 ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-[38px]"
                  onClick={() => {
                    setErr(null);
                    setStep((s) => (s === 3 ? 2 : 1));
                  }}
                >
                  <ChevronLeft size={14} className="mr-1" />
                  Back
                </Button>
              ) : (
                <Button type="button" variant="ghost" className="min-h-[38px]" onClick={onClose}>
                  Cancel
                </Button>
              )}
            </div>
            <div>
              {step < 3 ? (
                <Button type="submit" variant="primary" className="min-h-[38px]">
                  Next
                  <ChevronRight size={14} className="ml-1" />
                </Button>
              ) : (
                <Button type="submit" variant="primary" className="min-h-[38px]" disabled={pending}>
                  {pending ? "Adding…" : "Save parent"}
                </Button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Card that opens the parent enrolment wizard, like the staff and learner cards. */
export function GuardianEnrollCard({ learners }: { learners: Child[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState<{ text: string; id?: string } | null>(null);

  return (
    <Card id="new-guardian-form" className="scroll-mt-6 self-start">
      <CardHead
        title="Add a parent"
        sub="One form — the person, the children they hold and the consent on file."
        action={
          <Button
            type="button"
            size="sm"
            variant="primary"
            className="min-h-[36px] whitespace-nowrap sm:min-h-[32px]"
            onClick={() => setOpen(true)}
          >
            <UserPlus size={14} className="mr-1.5" />
            Open enrolment form
          </Button>
        }
      />
      <ol className="grid gap-2 text-[12.5px] text-ink-700">
        {[
          "Step 1 — Parent and contact: name, relationship, phone, email, national ID, town.",
          "Step 2 — Children: tick the learners this parent holds and set the primary child.",
          "Step 3 — Consent: WhatsApp opt-in, SMS fallback and an office note.",
        ].map((line) => (
          <li key={line} className="rounded-[10px] border border-border bg-paper-50 px-3 py-2">
            {line}
          </li>
        ))}
      </ol>
      {last ? (
        <p className="mt-3 text-[12.5px] font-semibold text-ok" role="status">
          {last.text}
        </p>
      ) : null}
      {open ? (
        <GuardianEnrollWizard
          learners={learners}
          onClose={() => setOpen(false)}
          onSaved={(text, id) => {
            notifyToast({ tone: "ok", title: "Parent added", body: text });
            setLast({ text, id });
            setOpen(false);
            router.refresh();
          }}
        />
      ) : null}
    </Card>
  );
}
