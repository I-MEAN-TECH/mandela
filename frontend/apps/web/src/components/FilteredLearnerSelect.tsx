"use client";

import { useId, useMemo, useState } from "react";

export interface LearnerOption {
  id: string;
  name: string;
  class?: string | null;
  stream?: string | null;
}

export interface LearnerFilters {
  search?: string;
  className?: string;
  stream?: string;
}

export function filterLearnerOptions(
  learners: LearnerOption[],
  filters: LearnerFilters,
  selectedId = "",
): LearnerOption[] {
  const term = filters.search?.trim().toLowerCase() ?? "";
  const matches = learners.filter((learner) => {
    if (filters.className && learner.class !== filters.className) return false;
    if (filters.stream && learner.stream !== filters.stream) return false;
    if (term) {
      const haystack = `${learner.name} ${learner.class ?? ""} ${learner.stream ?? ""}`.toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });
  const selected = selectedId ? learners.find((learner) => learner.id === selectedId) : undefined;
  return selected && !matches.some((learner) => learner.id === selected.id) ? [selected, ...matches] : matches;
}

export function FilteredLearnerSelect({
  learners,
  value,
  onChange,
  placeholder = "— pick learner —",
  className,
  lockedClass = null,
  size = "compact",
}: {
  learners: LearnerOption[];
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  lockedClass?: string | null;
  size?: "compact" | "touch";
}) {
  const [q, setQ] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [streamFilter, setStreamFilter] = useState("");
  const controlId = useId();
  const controlHeight = size === "touch" ? "min-h-[48px]" : "h-9";
  const focusStyle = size === "touch" ? "focus-visible:ring-2 focus-visible:ring-ink-700" : "";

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

  const filtered = useMemo(
    () => filterLearnerOptions(pool, { search: q, className: classFilter, stream: streamFilter }, value),
    [pool, q, classFilter, streamFilter, value],
  );

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="grid min-w-[140px] flex-1 gap-1 text-[11px] font-medium text-muted">
          <span id={`${controlId}-search-label`} className={size === "touch" ? "text-[12px] text-ink-700" : "sr-only"}>Search learner</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search learner…"
            aria-labelledby={`${controlId}-search-label`}
            className={`${controlHeight} w-full rounded-[10px] border border-border bg-surface px-2 text-[12.5px] text-ink-950 outline-none focus:border-ink-950 ${focusStyle}`}
          />
        </label>
        {classes.length > 0 && !lockedClass ? (
          <label className="grid gap-1 text-[11px] font-medium text-muted">
            <span id={`${controlId}-class-label`} className={size === "touch" ? "text-[12px] text-ink-700" : "sr-only"}>Class</span>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className={`${controlHeight} rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950 ${focusStyle}`}
              aria-labelledby={`${controlId}-class-label`}
            >
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        ) : null}
        {streams.length > 0 && !lockedClass ? (
          <label className="grid gap-1 text-[11px] font-medium text-muted">
            <span id={`${controlId}-stream-label`} className={size === "touch" ? "text-[12px] text-ink-700" : "sr-only"}>Stream</span>
            <select
              value={streamFilter}
              onChange={(e) => setStreamFilter(e.target.value)}
              className={`${controlHeight} rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950 ${focusStyle}`}
              aria-labelledby={`${controlId}-stream-label`}
            >
              <option value="">All streams</option>
              {streams.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <select
        className={className ?? `${controlHeight} w-full rounded-[10px] border border-border bg-surface px-2 text-[12.5px] text-ink-950 outline-none focus:border-ink-950 ${focusStyle}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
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
