"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { Download, Search, Upload } from "lucide-react";
import { Button, Card, CardHead, EmptyState, StatusPill } from "@mandela/ui";
import { ErrorSummary, useForm, Field, inputCls } from "@/components/Form";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import type { GuardianDirectoryData } from "@/lib/api";
import { upsertGuardianAction, importGuardiansAction } from "@/lib/api";

type WaFilter = "all" | "wa" | "no_wa" | "unlinked";

function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";

export function Guardians({ initial }: { initial: GuardianDirectoryData }) {
  const [data, setData] = useState(initial);
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importing, startImport] = useTransition();
  const [editing, setEditing] = useState<GuardianDirectoryData["guardians"][number] | null>(null);
  const [q, setQ] = useState("");
  const [waFilter, setWaFilter] = useState<WaFilter>("all");
  const [relFilter, setRelFilter] = useState<string>("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const form = useForm({
    fields: {
      fullName: { label: "Full name", required: true },
      phone: {
        label: "Phone number",
        required: true,
        validate: (v) => {
          const d = v.replace(/[^\d]/g, "");
          return /^(?:254|0)?[17]\d{8}$/.test(d) ? null : "must be a Kenyan number (07…, 01… or +2547…)";
        },
      },
      email: {
        label: "Email",
        validate: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : "must look like an email, e.g. jane@gmail.com"),
      },
    },
    initial: { relationship: "mother" },
    onSubmit: (values) => {
      startTransition(async () => {
        const r = await upsertGuardianAction({
          fullName: (values.fullName ?? "").trim(),
          phone: (values.phone ?? "").trim(),
          email: values.email ? values.email.trim() : undefined,
          relationship: values.relationship || "mother",
        });
        if (r.ok) {
          notifyToast({
            tone: "ok",
            title: "Guardian added",
            body: `${values.fullName ?? "Guardian"} added to the register.`,
          });
          form.reset();
          const { getGuardians } = await import("@/lib/api");
          const fresh = await getGuardians();
          if (!("error" in fresh)) setData(fresh);
        } else {
          notifyToast({
            tone: "danger",
            title: "Could not save guardian",
            body: r.error ?? "Please check the fields and try again.",
          });
        }
      });
    },
  });

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    startImport(async () => {
      try {
        const text = await file.text();
        const parsed = parseCsv(text);
        if ("error" in parsed) {
          notifyToast({ tone: "danger", title: "Invalid CSV", body: parsed.error });
          return;
        }
        const r = await importGuardiansAction(parsed.rows);
        if (r.ok) {
          const d = r.data as { imported: number; skipped: string[] };
          notifyToast({
            tone: d.skipped.length ? "warn" : "ok",
            title: "Guardians CSV imported",
            body:
              `Imported ${d.imported} guardian${d.imported === 1 ? "" : "s"}` +
              (d.skipped.length ? ` · skipped ${d.skipped.length}` : " — all rows in."),
          });
          const { getGuardians } = await import("@/lib/api");
          const fresh = await getGuardians();
          if (!("error" in fresh)) setData(fresh);
        } else {
          notifyToast({ tone: "danger", title: "Import failed", body: r.error ?? "Import failed." });
        }
      } finally {
        if (fileRef.current) fileRef.current.value = "";
      }
    });
  }

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.guardians.filter((g) => {
      if (waFilter === "wa" && !g.wa_opt_in) return false;
      if (waFilter === "no_wa" && g.wa_opt_in) return false;
      if (waFilter === "unlinked" && Boolean(g.children)) return false;
      if (relFilter && g.relationship !== relFilter) return false;
      if (term) {
        const hay = `${g.full_name} ${g.phone} ${g.email ?? ""} ${g.children ?? ""} ${g.relationship}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [data.guardians, q, waFilter, relFilter]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function exportCsv() {
    const header = ["Name", "Phone", "Email", "Relationship", "Children", "WhatsApp", "Status"];
    const body = filtered.map((g) => [
      g.full_name,
      g.phone,
      g.email ?? "",
      g.relationship,
      g.children ?? "",
      g.wa_opt_in ? "Opted in" : "No",
      g.active ? "Active" : "Inactive",
    ]);
    const csv = [header, ...body].map((row) => row.map((v) => csvCell(String(v))).join(",")).join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `guardians-register-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast({ tone: "ok", title: "Guardians CSV exported", body: `${filtered.length} guardian(s) exported.` });
  }

  const counts = useMemo(() => {
    const wa = data.guardians.filter((g) => g.wa_opt_in).length;
    const unlinked = data.guardians.filter((g) => !g.children).length;
    return {
      all: data.guardians.length,
      wa,
      no_wa: data.guardians.length - wa,
      unlinked,
    };
  }, [data.guardians]);

  return (
    <>
      <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.8fr)]">
        <Card className="min-w-0">
          <CardHead
            title="Guardians & Parents"
            sub={`${filtered.length} of ${data.guardians.length} shown · shared by Talk and Finances`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  onChange={onPickFile}
                  aria-label="Import guardians from CSV"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  loading={importing}
                  onClick={() => fileRef.current?.click()}
                  className="min-h-[36px] whitespace-nowrap sm:min-h-[32px]"
                >
                  <Upload size={14} className="mr-1.5" />
                  Import CSV
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={filtered.length === 0}
                  onClick={exportCsv}
                  className="min-h-[36px] whitespace-nowrap sm:min-h-[32px]"
                >
                  <Download size={14} className="mr-1.5" />
                  Export CSV
                </Button>
              </div>
            }
          />

          {/* Filters */}
          <div className="mb-3 grid gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: `All (${counts.all})` },
                    { id: "wa", label: `WhatsApp (${counts.wa})` },
                    { id: "no_wa", label: `No WhatsApp (${counts.no_wa})` },
                    { id: "unlinked", label: `Unlinked (${counts.unlinked})` },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      setWaFilter(chip.id);
                      setPage(0);
                    }}
                    className={`min-h-[34px] rounded-full px-3 text-[12px] font-semibold transition-colors ${
                      waFilter === chip.id
                        ? "bg-pine-700 text-white"
                        : "border border-border bg-surface text-ink-600 hover:bg-paper-100"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by relationship"
                  value={relFilter}
                  onChange={(e) => {
                    setRelFilter(e.target.value);
                    setPage(0);
                  }}
                  className="h-9 rounded-[10px] border border-border bg-surface px-2.5 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
                >
                  <option value="">All relationships</option>
                  <option value="mother">Mother</option>
                  <option value="father">Father</option>
                  <option value="guardian">Guardian</option>
                </select>

                <div className="relative w-full sm:w-56">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      setPage(0);
                    }}
                    placeholder="Search name, phone, child…"
                    aria-label="Search guardians"
                    className="h-9 w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
                  />
                </div>
              </div>
            </div>
          </div>

          {data.guardians.length === 0 ? (
            <EmptyState
              title="No guardians yet"
              body="Add a family contact or import a CSV. WhatsApp opt-in is recorded separately from message delivery."
            />
          ) : filtered.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-muted">No guardian matches the current filter.</p>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="grid gap-2.5 sm:hidden">
                {visible.map((g) => (
                  <article key={g.id} className="rounded-[12px] border border-border bg-paper-50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold text-ink-950">{g.full_name}</p>
                        <p className="mt-0.5 font-mono text-[11.5px] text-ink-600">{g.phone}</p>
                        {g.email ? <p className="truncate text-[11.5px] text-muted">{g.email}</p> : null}
                      </div>
                      <StatusPill tone={g.wa_opt_in ? "ok" : "neutral"}>
                        {g.wa_opt_in ? "WhatsApp" : "No WA"}
                      </StatusPill>
                    </div>
                    <p className="mt-1.5 text-[12px] text-ink-600">
                      <span className="capitalize">{g.relationship}</span> ·{" "}
                      {g.children ? `Linked: ${g.children}` : "No linked learners"}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between border-t border-border pt-2">
                      <StatusPill tone={g.active ? "ok" : "neutral"}>{g.active ? "active" : "inactive"}</StatusPill>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="min-h-[36px] whitespace-nowrap"
                        onClick={() => setEditing(g)}
                      >
                        Edit
                      </Button>
                    </div>
                  </article>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border">
                      {["Name", "Phone", "Relationship", "Children", "WhatsApp", "Status", ""].map((h, i) => (
                        <th key={h} className={`microlabel px-2.5 pb-2 pt-1 ${i >= 4 ? "text-right" : "text-left"}`}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((g) => (
                      <tr key={g.id} className="border-b border-paper-200 last:border-0 hover:bg-paper-50">
                        <td className="px-2.5 py-2.5">
                          <span className="block font-semibold text-ink-950">{g.full_name}</span>
                          {g.email ? <span className="block text-[11.5px] text-muted">{g.email}</span> : null}
                        </td>
                        <td className="px-2.5 py-2.5 font-mono text-[12px] text-ink-700">{g.phone}</td>
                        <td className="px-2.5 py-2.5 capitalize text-ink-700">{g.relationship}</td>
                        <td className="px-2.5 py-2.5 text-[12.5px] text-muted">
                          {g.children ?? <span className="text-ink-400">—</span>}
                        </td>
                        <td className="px-2.5 py-2.5 text-right">
                          <StatusPill tone={g.wa_opt_in ? "ok" : "neutral"}>{g.wa_opt_in ? "opted in" : "—"}</StatusPill>
                        </td>
                        <td className="px-2.5 py-2.5 text-right">
                          <StatusPill tone={g.active ? "ok" : "neutral"}>{g.active ? "active" : "inactive"}</StatusPill>
                        </td>
                        <td className="px-2.5 py-2.5 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="min-h-[32px] whitespace-nowrap"
                            onClick={() => setEditing(g)}
                          >
                            Edit
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <TablePaginationBar
                total={filtered.length}
                page={safePage}
                pageSize={pageSize}
                noun="guardians"
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(0);
                }}
              />
            </>
          )}
        </Card>

        {/* Add form */}
        <Card id="new-guardian-form" className="self-start">
          <CardHead title="Add a guardian" sub="Audit-logged; duplicate phones are refused" />
          <form className="grid gap-3" onSubmit={form.handleSubmit} noValidate>
            <ErrorSummary errors={form.summary} />
            <Field name="fullName" label="Full name" hint="As it appears on their ID." error={form.errorFor("fullName") ?? undefined}>
              <input {...form.bind("fullName")} className={inputCls(!!form.errorFor("fullName"))} autoComplete="off" />
            </Field>
            <Field name="phone" label="Phone number" hint="07…, 01… or +2547…" error={form.errorFor("phone") ?? undefined}>
              <input {...form.bind("phone")} type="tel" inputMode="tel" className={inputCls(!!form.errorFor("phone"))} autoComplete="off" />
            </Field>
            <Field name="email" label="Email" optional error={form.errorFor("email") ?? undefined}>
              <input {...form.bind("email")} type="email" className={inputCls(!!form.errorFor("email"))} autoComplete="off" />
            </Field>
            <fieldset>
              <legend className="text-[12.5px] font-semibold text-ink-700">Relationship</legend>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {[
                  { v: "mother", label: "Mother" },
                  { v: "father", label: "Father" },
                  { v: "guardian", label: "Guardian" },
                ].map((o) => (
                  <label
                    key={o.v}
                    className={`inline-flex min-h-[36px] cursor-pointer items-center rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors ${
                      form.values.relationship === o.v
                        ? "border-pine-700 bg-pine-700 text-white"
                        : "border-border bg-surface text-ink-600 hover:bg-paper-100"
                    }`}
                  >
                    <input
                      type="radio"
                      name="relationship"
                      value={o.v}
                      checked={form.values.relationship === o.v}
                      onChange={() => form.setValue("relationship", o.v)}
                      className="sr-only"
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="pt-1">
              <Button type="submit" variant="primary" loading={pending} className="min-h-[38px]">
                Add to register
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {editing ? (
        <EditGuardianDialog
          guardian={editing}
          onClose={() => setEditing(null)}
          onSaved={async (text) => {
            notifyToast({ tone: "ok", title: "Guardian updated", body: text });
            setEditing(null);
            const { getGuardians } = await import("@/lib/api");
            const fresh = await getGuardians();
            if (!("error" in fresh)) setData(fresh);
          }}
        />
      ) : null}
    </>
  );
}

/**
 * Edit dialog — same fields as the add form, same validation, pre-filled.
 */
function EditGuardianDialog({
  guardian,
  onClose,
  onSaved,
}: {
  guardian: GuardianDirectoryData["guardians"][number];
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [fullName, setFullName] = useState(guardian.full_name);
  const [phone, setPhone] = useState(guardian.phone);
  const [email, setEmail] = useState(guardian.email ?? "");
  const [relationship, setRelationship] = useState(guardian.relationship);
  const [waOptIn, setWaOptIn] = useState(guardian.wa_opt_in);

  const save = () => {
    setErr(null);
    if (fullName.trim().length < 3) return setErr("Full name needs at least 3 letters.");
    const d = phone.replace(/[^\d]/g, "");
    if (!/^(?:254|0)?[17]\d{8}$/.test(d)) return setErr("Phone must be a Kenyan number — 07…, 01… or +2547…");
    start(async () => {
      const r = await upsertGuardianAction({
        id: guardian.id,
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        relationship,
        waOptIn,
      });
      if (!r.ok) {
        setErr(r.error ?? "Could not save.");
        return;
      }
      onSaved(`${fullName.trim()} updated — the change is on the audit trail.`);
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${guardian.full_name}`}
    >
      <div className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-[480px] overflow-y-auto rounded-[16px] border border-border bg-surface p-4 shadow-2 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="microlabel">Edit guardian</p>
            <p className="font-display text-xl font-bold text-ink-950">{guardian.full_name}</p>
          </div>
          <Button variant="ghost" size="sm" className="min-h-[36px] sm:min-h-[32px]" onClick={onClose}>
            Close
          </Button>
        </div>
        <form
          className="mt-4 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          noValidate
        >
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="eg-name">
              Full name *
            </label>
            <input id="eg-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="eg-phone">
              Phone * <span className="font-normal text-muted">(07…, 01… or +2547…)</span>
            </label>
            <input
              id="eg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="eg-email">
              Email (optional)
            </label>
            <input
              id="eg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <fieldset>
            <legend className="text-[12.5px] font-semibold text-ink-700">Relationship</legend>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {["mother", "father", "guardian"].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setRelationship(v)}
                  className={`inline-flex min-h-[36px] items-center rounded-full px-4 text-[12.5px] font-semibold capitalize transition-colors ${
                    relationship === v
                      ? "bg-pine-700 text-white"
                      : "border border-border bg-surface text-ink-600 hover:bg-paper-100"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-[13px] text-ink-700">
            <input
              type="checkbox"
              checked={waOptIn}
              onChange={(e) => setWaOptIn(e.target.checked)}
              className="h-4 w-4"
            />
            Opted into WhatsApp announcements
          </label>
          {err ? (
            <p role="alert" className="text-[12.5px] font-semibold text-danger">
              {err}
            </p>
          ) : null}
          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" variant="primary" className="min-h-[38px]" loading={pending}>
              Save changes
            </Button>
            <Button type="button" variant="ghost" className="min-h-[38px]" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Minimal CSV parser: header row (name,phone,email,relationship), quoted cells, CRLF-safe. */
export function parseCsv(text: string): { rows: { fullName: string; phone: string; email?: string; relationship: string }[] } | { error: string } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return { error: "The file needs a header row plus at least one guardian row." };
  const split = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (ch === '"') {
        if (q && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          q = !q;
        }
      } else if (ch === "," && !q) {
        out.push(cur);
        cur = "";
      } else cur += ch;
    }
    out.push(cur);
    return out.map((c) => c.trim());
  };
  const header = split(lines[0]!).map((h) => h.toLowerCase().replace(/[^a-z]/g, ""));
  const idx = (names: string[]) => header.findIndex((h) => names.includes(h));
  const iName = idx(["name", "fullname", "guardianname", "parentname"]);
  const iPhone = idx(["phone", "phonenumber", "mobile", "tel"]);
  const iEmail = idx(["email", "emailaddress"]);
  const iRel = idx(["relationship", "relation", "role"]);
  if (iName < 0 || iPhone < 0) {
    return { error: "The header needs at least a name and a phone column (e.g. name,phone,email,relationship)." };
  }
  const relMap: Record<string, string> = { mother: "mother", father: "father", guardian: "guardian", parent: "guardian" };
  const rows: { fullName: string; phone: string; email?: string; relationship: string }[] = [];
  for (const line of lines.slice(1)) {
    const cells = split(line);
    const fullName = cells[iName] ?? "";
    const phone = cells[iPhone] ?? "";
    if (!fullName || !phone) continue;
    const relationship = relMap[cells[iRel]?.toLowerCase() ?? "guardian"] ?? "guardian";
    rows.push({ fullName, phone, email: iEmail >= 0 ? cells[iEmail] || undefined : undefined, relationship });
  }
  return { rows };
}
