"use client";

import { useMemo, useState } from "react";

export interface LearnerOption {
  id: string;
  name: string;
  class?: string | null;
  stream?: string | null;
}

export function FilteredLearnerSelect({
  learners,
  value,
  onChange,
  placeholder = "— pick learner —",
  className = "h-9 w-full rounded-[10px] border border-border bg-surface px-2 text-[12.5px] text-ink-950 outline-none focus:border-ink-950",
  lockedClass = null,
}: {
  learners: LearnerOption[];
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  /** When set, only learners of this class are listed and the class/stream
   *  filters collapse — the form's own class picker has already chosen it. */
  lockedClass?: string | null;
}) {
  const [q, setQ] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [streamFilter, setStreamFilter] = useState("");

  const pool = useMemo(
    () => (lockedClass ? learners.filter((l) => l.class === lockedClass) : learners),
    [learners, lockedClass],
  );
  const classes = useMemo(
    () => Array.from(new Set(pool.map((l) => l.class).filter(Boolean))) as string[],
    [pool],
  );
  const streams = useMemo(
    () => Array.from(new Set(pool.map((l) => l.stream).filter(Boolean))) as string[],
    [pool],
  );

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return pool.filter((l) => {
      if (classFilter && l.class !== classFilter) return false;
      if (streamFilter && l.stream !== streamFilter) return false;
      if (term) {
        const hay = `${l.name} ${l.class ?? ""} ${l.stream ?? ""}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [pool, q, classFilter, streamFilter]);

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search learner…"
          className="h-9 min-w-[140px] flex-1 rounded-[10px] border border-border bg-surface px-2 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
        />
        {classes.length > 0 && !lockedClass ? (
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950"
            aria-label="Filter by class"
          >
            <option value="">All classes</option>
            {classes.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        ) : null}
        {streams.length > 0 && !lockedClass ? (
          <select
            value={streamFilter}
            onChange={(e) => setStreamFilter(e.target.value)}
            className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950"
            aria-label="Filter by stream"
          >
            <option value="">All streams</option>
            {streams.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        ) : null}
      </div>
      <select className={className} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{placeholder}</option>
        {filtered.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
            {l.class ? ` · ${l.class}` : ""}
            {l.stream ? ` · ${l.stream}` : ""}
          </option>
        ))}
      </select>
      <p className="text-[10.5px] text-muted">
        {filtered.length} of {pool.length} learners{lockedClass ? ` in ${lockedClass}` : ""}
      </p>
    </div>
  );
}
