"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button, Card, CardHead, EmptyState, StatusPill, Wizard } from "@mandela/ui";
import {
  setCurriculumPackAction,
  attachClassLevelAction,
  createCurriculumAction,
  deleteCurriculumAction,
  getCurriculumContext,
  updateCurriculumAction,
  type CurriculumSetupData,
  type CurriculumContext,
  type CurriculumPackRow,
} from "@/lib/api";

/**
 * Curriculum Setup ⑯ — the client surfaces. The pack stays DATA; this screen
 * creates, edits and removes packs, switches which run, places each class on a
 * ladder, and shows the resolver so the adaptivity contract is visible, not
 * believed. Forms follow the shared form standards: one column, labels above
 * inputs, inline feedback.
 */

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";
const LABEL_CLS = "text-[12px] font-semibold text-ink-700";

function defaultsOf(vocab: CurriculumPackRow["vocab"]) {
  return {
    learner_label: vocab?.learner_label ?? "Learner",
    level_label: vocab?.level_label ?? "Grade",
    area_label: vocab?.area_label ?? "Learning Area",
    unit_label: vocab?.unit_label ?? "",
    subunit_label: vocab?.subunit_label ?? "",
  };
}

export function PackToggles({ packs }: { packs: CurriculumPackRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<CurriculumPackRow | null>(null);
  const [removing, setRemoving] = useState<CurriculumPackRow | null>(null);

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, okText: string) {
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error ?? "Failed" });
      if (r.ok) router.refresh();
    });
  }

  return (
    <Card>
      <CardHead
        title="Curriculum packs"
        sub="What the school runs. Each pack has its own ladder, learning areas and grading scale."
        action={
          <Button variant="primary" size="sm" className="min-h-[34px]" onClick={() => setCreating(true)}>
            <Plus size={14} className="mr-1.5" aria-hidden />
            Add curriculum
          </Button>
        }
      />
      <div className="flex flex-col divide-y divide-paper-200">
        {packs.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-2 py-3">
            <div className="min-w-[220px] flex-1">
              <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-ink-950">
                {p.name}
                {p.is_default ? <StatusPill tone="ok">Default</StatusPill> : null}
                {p.enabled ? null : <StatusPill tone="neutral">Off</StatusPill>}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">
                <span className="font-mono text-[11px]">{p.code}</span> · {p.level_count} {p.level_count === 1 ? "level" : "levels"} · {p.area_count} areas · {p.class_count} {p.class_count === 1 ? "class" : "classes"}
                {p.scheme ? ` · ${p.scheme}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button variant="ghost" size="sm" className="min-h-[32px]" onClick={() => setEditing(p)}>
                <Pencil size={13} className="mr-1.5" aria-hidden />
                Edit
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="min-h-[32px]"
                disabled={pending || (p.enabled && p.class_count > 0)}
                title={p.enabled && p.class_count > 0 ? "Move its classes to another pack first" : undefined}
                onClick={() => run(() => setCurriculumPackAction({ code: p.code, enabled: !p.enabled }), `${p.name} ${p.enabled ? "turned off" : "turned on"}`)}
              >
                {p.enabled ? "Turn off" : "Turn on"}
              </Button>
              {!p.is_default ? (
                <Button variant="ghost" size="sm" className="min-h-[32px]" disabled={pending} onClick={() => run(() => setCurriculumPackAction({ code: p.code, makeDefault: true }), `${p.name} is now the default`)}>
                  Make default
                </Button>
              ) : null}
              <button
                type="button"
                aria-label={`Delete ${p.name}`}
                title={p.class_count > 0 ? "Move its classes to another pack first" : "Delete this curriculum"}
                disabled={pending || p.class_count > 0}
                onClick={() => setRemoving(p)}
                className="grid h-8 w-8 place-items-center rounded-full text-muted transition-colors hover:bg-paper-100 hover:text-danger disabled:opacity-40"
              >
                <Trash2 size={14} aria-hidden />
              </button>
            </div>
          </div>
        ))}
      </div>
      {msg ? (
        <p className={msg.ok ? "mt-2 text-[12.5px] text-ok" : "mt-2 text-[12.5px] text-danger"} role="status">
          {msg.text}
        </p>
      ) : null}

      {creating ? (
        <CreateDialog
          packs={packs}
          onClose={() => setCreating(false)}
          onDone={(text, ok) => {
            setCreating(false);
            setMsg({ ok, text });
            if (ok) router.refresh();
          }}
        />
      ) : null}
      {editing ? (
        <EditDialog
          pack={editing}
          onClose={() => setEditing(null)}
          onDone={(text, ok) => {
            setEditing(null);
            setMsg({ ok, text });
            if (ok) router.refresh();
          }}
        />
      ) : null}
      {removing ? (
        <DeleteDialog
          pack={removing}
          onClose={() => setRemoving(null)}
          onDone={(text, ok) => {
            setRemoving(null);
            setMsg({ ok, text });
            if (ok) router.refresh();
          }}
        />
      ) : null}
    </Card>
  );
}

function Modal({ title, sub, onClose, children }: {
  title: string;
  sub?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/40 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-[560px] rounded-[var(--radius)] border border-border bg-surface p-5 shadow-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">Curriculum</p>
            <p className="font-display text-xl font-bold text-ink-950">{title}</p>
            {sub ? <p className="mt-1 text-[12.5px] text-muted">{sub}</p> : null}
          </div>
          <Button variant="ghost" size="sm" className="min-h-[32px]" onClick={onClose}>Close</Button>
        </div>
        {children}
      </div>
    </div>
  );
}

function CreateDialog({ packs, onClose, onDone }: {
  packs: CurriculumPackRow[];
  onClose: () => void;
  onDone: (text: string, ok: boolean) => void;
}) {
  const [pending, start] = useTransition();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [copyFrom, setCopyFrom] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setErr(null);
    const clean = code.trim().toLowerCase();
    if (!/^[a-z][a-z0-9-]{1,29}$/.test(clean)) return { error: "Code must start with a letter and use only a-z, 0-9 and dashes (2-30 characters)." };
    if (name.trim().length < 2) return { error: "Give the curriculum a name." };
    return new Promise<string | null | { error: string }>((resolve) => {
      start(async () => {
        const r = await createCurriculumAction({ code: clean, name: name.trim(), copyFrom: copyFrom || null });
        if (!r.ok) {
          setErr(r.error ?? "Could not create the curriculum");
          return resolve({ error: r.error ?? "Could not create the curriculum" });
        }
        const text = `${name.trim()} created${copyFrom ? ` — copied from ${copyFrom}` : " — empty pack, add levels before using it"}.`;
        onDone(text, true);
        resolve(text);
      });
    });
  }

  return (
    <Modal title="Add a curriculum" sub="Start blank, or copy an existing pack to keep its ladder, areas and grading scale." onClose={onClose}>
      <Wizard
        doneTitle="Curriculum created"
        doneHint="Add levels before using it."
        renderDoneActions={() => <Button size="sm" onClick={onClose}>Close</Button>}
        steps={[
          {
            title: "Details",
            hint: "Create a new curriculum pack.",
            content: (
              <div className="mt-4 grid gap-3">
        <label className="grid gap-1">
          <span className={LABEL_CLS}>Code *</span>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. cbe-sec" className={`${INPUT_CLS} font-mono`} />
          <span className="text-[11.5px] text-muted">Short key used in the system. Letters, numbers and dashes only.</span>
        </label>
        <label className="grid gap-1">
          <span className={LABEL_CLS}>Name *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. CBE Senior School" className={INPUT_CLS} />
        </label>
        <label className="grid gap-1">
          <span className={LABEL_CLS}>Copy from</span>
          <select value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)} className={INPUT_CLS}>
            <option value="">Start blank</option>
            {packs.map((p) => (
              <option key={p.code} value={p.code}>{p.name}</option>
            ))}
          </select>
          <span className="text-[11.5px] text-muted">A copied pack keeps its grades, subjects and grading scale. You can edit it after.</span>
        </label>
        {err ? <p className="text-[12.5px] font-semibold text-danger" role="alert">{err}</p> : null}
              </div>
            ),
            validate: () => {
              const clean = code.trim().toLowerCase();
              if (!/^[a-z][a-z0-9-]{1,29}$/.test(clean)) return "Code must start with a letter and use only a-z, 0-9 and dashes (2-30 characters).";
              if (name.trim().length < 2) return "Give the curriculum a name.";
              return null;
            },
            answers: [
              { label: "Code", value: code || "�" },
              { label: "Name", value: name || "�" },
              { label: "Copy from", value: copyFrom || "blank" },
            ],
          },
        ]}
        onConfirm={submit}
      />
      <div className="mt-4 flex justify-end">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
      </div>
    </Modal>
  );
}

function EditDialog({ pack, onClose, onDone }: {
  pack: CurriculumPackRow;
  onClose: () => void;
  onDone: (text: string, ok: boolean) => void;
}) {
  const [pending, start] = useTransition();
  const [name, setName] = useState(pack.name);
  const [vocab, setVocab] = useState(defaultsOf(pack.vocab));
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setErr(null);
    if (name.trim().length < 2) return { error: "Name must be at least 2 characters." };
    return new Promise<string | null | { error: string }>((resolve) => {
      start(async () => {
        const r = await updateCurriculumAction({
          code: pack.code,
          name: name.trim(),
          vocab: {
            learner_label: vocab.learner_label.trim() || "Learner",
            level_label: vocab.level_label.trim() || "Grade",
            area_label: vocab.area_label.trim() || "Learning Area",
            unit_label: vocab.unit_label.trim() || null,
            subunit_label: vocab.subunit_label.trim() || null,
          },
        });
        if (!r.ok) {
          setErr(r.error ?? "Could not save the curriculum");
          return resolve({ error: r.error ?? "Could not save the curriculum" });
        }
        const text = `${name.trim()} saved — forms now use its words.`;
        onDone(text, true);
        resolve(text);
      });
    });
  }

  return (
    <Modal title={`Edit ${pack.name}`} sub="Rename the pack or change the words every form and report card uses." onClose={onClose}>
      <Wizard
        doneTitle="Curriculum saved"
        doneHint="Forms now use its words."
        renderDoneActions={() => <Button size="sm" onClick={onClose}>Close</Button>}
        steps={[
          {
            title: "Details",
            hint: "Rename the pack or change its words.",
            content: (
              <div className="mt-4 grid gap-3">
        <label className="grid gap-1">
          <span className={LABEL_CLS}>Name *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLS} />
        </label>
        <div className="grid gap-2 rounded-[10px] border border-border bg-paper-50 p-3">
          <p className="text-[12px] font-semibold text-ink-950">The pack&apos;s words</p>
          <p className="text-[11.5px] text-muted">These labels appear on forms, registers and report cards. Blank units hide the strand picker.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1">
              <span className={LABEL_CLS}>Learners are called</span>
              <input value={vocab.learner_label} onChange={(e) => setVocab({ ...vocab, learner_label: e.target.value })} className={INPUT_CLS} />
            </label>
            <label className="grid gap-1">
              <span className={LABEL_CLS}>Levels are called</span>
              <input value={vocab.level_label} onChange={(e) => setVocab({ ...vocab, level_label: e.target.value })} className={INPUT_CLS} />
            </label>
            <label className="grid gap-1">
              <span className={LABEL_CLS}>Subjects are called</span>
              <input value={vocab.area_label} onChange={(e) => setVocab({ ...vocab, area_label: e.target.value })} className={INPUT_CLS} />
            </label>
            <label className="grid gap-1">
              <span className={LABEL_CLS}>Units are called</span>
              <input value={vocab.unit_label} onChange={(e) => setVocab({ ...vocab, unit_label: e.target.value })} placeholder="e.g. Strand" className={INPUT_CLS} />
            </label>
            <label className="grid gap-1 sm:col-span-2">
              <span className={LABEL_CLS}>Sub-units are called</span>
              <input value={vocab.subunit_label} onChange={(e) => setVocab({ ...vocab, subunit_label: e.target.value })} placeholder="e.g. Sub-strand" className={INPUT_CLS} />
            </label>
          </div>
        </div>
        {err ? <p className="text-[12.5px] font-semibold text-danger" role="alert">{err}</p> : null}
              </div>
            ),
            validate: () => (name.trim().length < 2 ? "Name must be at least 2 characters." : null),
            answers: [{ label: "Name", value: name || "-" }],
          },
        ]}
        onConfirm={submit}
      />
      <div className="mt-4 flex justify-end">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
      </div>
    </Modal>
  );
}

function DeleteDialog({ pack, onClose, onDone }: {
  pack: CurriculumPackRow;
  onClose: () => void;
  onDone: (text: string, ok: boolean) => void;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const submit = () => {
    setErr(null);
    start(async () => {
      const r = await deleteCurriculumAction({ code: pack.code });
      if (!r.ok) {
        setErr(r.error ?? "Could not delete the curriculum");
        return;
      }
      onDone(`${pack.name} deleted.`, true);
    });
  };

  return (
    <Modal title={`Delete ${pack.name}?`} sub="This removes its grades, learning areas and grading scale. It cannot be undone." onClose={onClose}>
      <div className="mt-4 grid gap-3">
        {pack.class_count > 0 ? (
          <p className="rounded-[10px] border border-warn/40 bg-warn-bg p-3 text-[12.5px] text-warn">
            {pack.class_count} class{pack.class_count === 1 ? "" : "es"} still use this pack. Move them first.
          </p>
        ) : (
          <p className="text-[13px] text-ink-700">No classes use this pack, so it is safe to remove.</p>
        )}
        {err ? <p className="text-[12.5px] font-semibold text-danger" role="alert">{err}</p> : null}
        <div className="flex items-center gap-2">
          <Button type="button" variant="danger" disabled={pending || pack.class_count > 0} onClick={submit}>
            {pending ? "Deleting…" : "Delete curriculum"}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>Keep it</Button>
        </div>
      </div>
    </Modal>
  );
}

export function ClassLadder({ data }: { data: CurriculumSetupData }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [q, setQ] = useState("");
  const [packFilter, setPackFilter] = useState("");

  const needle = q.trim().toLowerCase();
  const classes = data.classes.filter(
    (cl) =>
      (!packFilter || (packFilter === "__none" ? !cl.curriculum_code : cl.curriculum_code === packFilter)) &&
      (!needle || cl.name.toLowerCase().includes(needle)),
  );

  return (
    <Card>
      <CardHead title="Class ladder" sub="Every class sits on ONE position of ONE pack's ladder." />
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[170px] flex-1">
          <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search class…"
            aria-label="Search classes"
            className="h-9 w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
          />
        </div>
        <select
          value={packFilter}
          onChange={(e) => setPackFilter(e.target.value)}
          aria-label="Filter by curriculum pack"
          className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950"
        >
          <option value="">All packs</option>
          <option value="__none">Not attached</option>
          {Object.entries(data.ladder).map(([code, v]) => (
            <option key={code} value={code}>{v.label}</option>
          ))}
        </select>
        <span className="numeral text-[11.5px] text-muted">{classes.length} of {data.classes.length}</span>
      </div>

      {data.classes.length === 0 ? (
        <EmptyState title="No classes yet" body="Create classes in People, then attach each one to a curriculum level." />
      ) : classes.length === 0 ? (
        <p className="py-4 text-center text-[13px] text-muted">No class matches that filter.</p>
      ) : (
        <div className="flex flex-col divide-y divide-paper-200">
          {classes.map((cl) => (
            <div key={cl.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-[14px] font-semibold text-ink-950">{cl.name}</p>
                <p className="mt-0.5 text-[12px] text-muted">
                  {cl.curriculum_code ? `${cl.curriculum_code.toUpperCase()} · ${cl.level_code ?? "no level"}` : "Not attached to any curriculum"}
                </p>
              </div>
              <LadderSelect
                classId={cl.id}
                current={cl.level_code}
                currentPack={cl.curriculum_code}
                ladder={data.ladder}
                disabled={pending}
                onMove={(levelId) =>
                  start(async () => {
                    const r = await attachClassLevelAction({ classId: cl.id, levelId });
                    setMsg(r.ok ? { ok: true, text: `${cl.name} moved` } : { ok: false, text: r.error ?? "Failed" });
                    if (r.ok) router.refresh();
                  })
                }
              />
            </div>
          ))}
        </div>
      )}
      {msg ? (
        <p className={msg.ok ? "mt-2 text-[12.5px] text-ok" : "mt-2 text-[12.5px] text-danger"} role="status">
          {msg.text}
        </p>
      ) : null}
    </Card>
  );
}

function LadderSelect({
  current,
  currentPack,
  ladder,
  disabled,
  onMove,
}: {
  classId: number;
  current: string | null;
  currentPack: string | null;
  ladder: Record<string, { label: string; levels: { id: number; code: string; label: string }[] }>;
  disabled: boolean;
  onMove: (levelId: number) => void;
}) {
  const [pack, setPack] = useState(currentPack ?? "");
  const [levelId, setLevelId] = useState("");
  const opts = pack ? (ladder[pack]?.levels ?? []) : [];
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1">
        <span className={LABEL_CLS}>Pack</span>
        <select
          value={pack}
          onChange={(e) => {
            setPack(e.target.value);
            setLevelId("");
          }}
          className="h-10 min-w-[130px] rounded-[10px] border border-border bg-surface px-2.5 text-[13px] text-ink-950 outline-none focus:border-ink-950"
        >
          <option value="">Choose…</option>
          {Object.entries(ladder).map(([code, v]) => (
            <option key={code} value={code}>{v.label}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className={LABEL_CLS}>{current ? "Move to" : "Attach"}</span>
        <select
          value={levelId}
          onChange={(e) => setLevelId(e.target.value)}
          disabled={!pack}
          className="h-10 min-w-[130px] rounded-[10px] border border-border bg-surface px-2.5 text-[13px] text-ink-950 outline-none focus:border-ink-950 disabled:opacity-50"
        >
          <option value="">Choose…</option>
          {opts.map((l) => (
            <option key={l.id} value={l.id}>{l.label}</option>
          ))}
        </select>
      </label>
      <Button variant="secondary" disabled={disabled || !levelId} onClick={() => onMove(Number(levelId))}>
        Move
      </Button>
    </div>
  );
}

/**
 * The resolver — one class's real context. Vocabulary, flags, grading scale,
 * and the learning areas of THAT level (roots with their strands). Search and
 * grouping keep a large senior-school area list readable.
 */
export function ResolverProbe({ classIds }: { classIds: { id: number; name: string }[] }) {
  const [classId, setClassId] = useState<number | "">(classIds[0]?.id ?? "");
  const [ctx, setCtx] = useState<CurriculumContext | null>(null);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Set<number>>(new Set());

  async function probe(id: number) {
    setLoading(true);
    try {
      const r = await getCurriculumContext(id);
      setCtx("context" in r ? r.context : null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (classIds[0]?.id) void probe(classIds[0].id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const needle = q.trim().toLowerCase();
  const areas = useMemo(() => {
    if (!ctx) return [];
    if (!needle) return ctx.areas;
    return ctx.areas
      .map((a) => ({
        ...a,
        children: a.children.filter((c) => c.name.toLowerCase().includes(needle)),
      }))
      .filter((a) => a.name.toLowerCase().includes(needle) || a.children.length > 0);
  }, [ctx, needle]);

  const strandCount = ctx ? ctx.areas.reduce((n, a) => n + a.children.length, 0) : 0;

  const toggle = (id: number) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <Card>
      <CardHead
        title="The resolver — what every form will see"
        sub="Pick a class. One context: its level, vocabulary, grading scale, capability flags and learning areas."
      />

      <div className="mb-4 grid gap-3 sm:max-w-md">
        <label className="grid gap-1">
          <span className={LABEL_CLS}>Class</span>
          <select
            value={classId}
            onChange={(e) => {
              const v = Number(e.target.value);
              setClassId(v);
              if (v) void probe(v);
            }}
            className={INPUT_CLS}
          >
            {classIds.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
      </div>

      {loading ? <p className="text-[12.5px] text-muted">Resolving…</p> : null}

      {ctx ? (
        <div className="grid gap-3.5">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
            <span className="rounded-full border border-border bg-paper-50 px-2.5 py-1 font-semibold text-ink-950">{ctx.name}</span>
            {ctx.level_label ? <span className="rounded-full border border-border bg-paper-50 px-2.5 py-1 text-ink-700">{ctx.level_label}</span> : null}
            <span className="rounded-full border border-border bg-paper-50 px-2.5 py-1 text-ink-700">{ctx.scheme_name}</span>
          </div>

          <div className="grid gap-3 lg:grid-cols-3">
            <div className="rounded-[10px] border border-border bg-paper-50 p-3">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">Vocabulary</p>
              <ul className="mt-2 space-y-1 text-[13px] text-ink-900">
                <li>People: <strong className="font-semibold">{ctx.vocab.learner_label}</strong></li>
                <li>Levels: <strong className="font-semibold">{ctx.vocab.level_label}</strong></li>
                <li>Subjects: <strong className="font-semibold">{ctx.vocab.area_label}</strong></li>
                <li>Units: <strong className="font-semibold">{ctx.vocab.unit_label ?? "—"}</strong></li>
                <li>Sub-units: <strong className="font-semibold">{ctx.vocab.subunit_label ?? "—"}</strong></li>
              </ul>
            </div>
            <div className="rounded-[10px] border border-border bg-paper-50 p-3">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">Capability flags</p>
              <ul className="mt-2 space-y-1 text-[13px] text-ink-900">
                <li>{ctx.flags.has_strands ? "Strand picker is on" : "No strand picker"}</li>
                <li>{ctx.flags.has_pathways ? "Pathway chooser is on" : "No pathway chooser"}</li>
                <li>{ctx.flags.marks_range ? `Marks ${ctx.flags.marks_range[0]}–${ctx.flags.marks_range[1]}` : "Grade keys only, no marks"}</li>
                <li>{ctx.flags.has_coursework ? "Coursework/exam split" : "One component"}</li>
              </ul>
            </div>
            <div className="rounded-[10px] border border-border bg-paper-50 p-3">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">Grading scale</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ctx.scale.length === 0 ? (
                  <span className="text-[12.5px] text-muted">No scale on this pack.</span>
                ) : (
                  ctx.scale.map((s) => (
                    <span key={s.k} className="rounded-full border border-border bg-surface px-2.5 py-1 text-[12px] font-semibold text-ink-900">
                      {s.k}{typeof s.min === "number" ? ` · ${s.min}+` : ""}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="rounded-[10px] border border-border">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5">
              <div>
                <p className="text-[13px] font-semibold text-ink-950">Areas for {ctx.level_label ?? "this level"}</p>
                <p className="text-[11.5px] text-muted">{ctx.areas.length} {ctx.vocab.area_label.toLowerCase()}{ctx.areas.length === 1 ? "" : "s"} · {strandCount} {strandCount === 1 ? "strand" : "strands"}</p>
              </div>
              <div className="relative w-full sm:w-56">
                <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search areas…"
                  aria-label="Search learning areas"
                  className="h-9 w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
                />
              </div>
            </div>
            {ctx.areas.length === 0 ? (
              <EmptyState title="No areas on this level" body="This pack has no learning areas for this grade yet. Copy another pack or add areas in a later setup step." />
            ) : areas.length === 0 ? (
              <p className="px-3 py-4 text-[13px] text-muted">No area matches that search.</p>
            ) : (
              <ul className="divide-y divide-paper-200">
                {areas.map((a) => {
                  const expanded = open.has(a.id) || (needle.length > 0 && a.children.length > 0);
                  return (
                    <li key={a.id}>
                      <button
                        type="button"
                        onClick={() => a.children.length > 0 && toggle(a.id)}
                        aria-expanded={a.children.length > 0 ? expanded : undefined}
                        className={`flex w-full items-center gap-2 px-3 py-2 text-left ${a.children.length > 0 ? "hover:bg-paper-50" : "cursor-default"}`}
                      >
                        {a.children.length > 0 ? (
                          expanded ? <ChevronDown size={13} className="shrink-0 text-muted" aria-hidden /> : <ChevronRight size={13} className="shrink-0 text-muted" aria-hidden />
                        ) : (
                          <span className="w-[13px] shrink-0" aria-hidden />
                        )}
                        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink-950">{a.name}</span>
                        {a.pathway ? <span className="rounded-full bg-paper-100 px-2 py-0.5 text-[10.5px] font-semibold text-ink-700">{a.pathway}</span> : null}
                        <span className="font-mono text-[10.5px] text-muted">{a.code}</span>
                        {a.children.length > 0 ? <span className="numeral text-[11px] text-muted">{a.children.length}</span> : null}
                      </button>
                      {expanded && a.children.length > 0 ? (
                        <ul className="ml-8 border-l border-border pb-2 pl-3">
                          {a.children.map((c) => (
                            <li key={c.id} className="flex items-center gap-2 py-1 text-[12.5px] text-ink-700">
                              <span className="min-w-0 flex-1 truncate">{c.name}</span>
                              <span className="font-mono text-[10.5px] text-muted">{c.code}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </Card>
  );
}
