"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, CardHead, Money, SelectMenu, StatusPill, EmptyState, Wizard } from "@mandela/ui";
import { notifyToast } from "@/components/ToastHost";
import {
  upsertRouteAction, upsertBusAction, addStopAction, runTripAction, setRouteActiveAction,
  deleteRouteAction, deleteBusAction, type TransportData,
} from "@/lib/api";

const INPUT = "h-11 w-full rounded-sm border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-primary";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-ink-700">{label}</span>
      {children}
    </label>
  );
}

/** Transport client — routes & fees, stops, buses, and AM/PM trips, all in step forms. */
export function TransportClient({
  routes,
  buses,
  trips,
}: {
  routes: TransportData["routes"];
  buses: TransportData["buses"];
  trips: TransportData["trips"];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Route form
  const [routeKey, setRouteKey] = useState(0);
  const [rName, setRName] = useState("");
  const [rFee, setRFee] = useState("");
  const [rEditId, setREditId] = useState<string | null>(null);

  // Stop form
  const [stopKey, setStopKey] = useState(0);
  const [stopRoute, setStopRoute] = useState("");
  const [stopName, setStopName] = useState("");
  const [stopAt, setStopAt] = useState("");

  // Bus form
  const [busKey, setBusKey] = useState(0);
  const [bReg, setBReg] = useState("");
  const [bCap, setBCap] = useState("30");
  const [bRoute, setBRoute] = useState("");
  const [bEditId, setBEditId] = useState<string | null>(null);

  // Trip form
  const [tripKey, setTripKey] = useState(0);
  const [tripBus, setTripBus] = useState("");
  const [tripDir, setTripDir] = useState<"am" | "pm">("am");
  const [tripDone, setTripDone] = useState(true);

  const say = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    notifyToast({ title: ok ? "Transport" : "Not saved", body: text, tone: ok ? "ok" : "danger" });
  };

  const editRoute = (r: TransportData["routes"][number]) => {
    setREditId(r.id); setRName(r.name); setRFee(String(Math.round(Number(r.fee_term_cents) / 100)));
    setRouteKey((k) => k + 1);
    document.querySelector("#route-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const removeRoute = (r: TransportData["routes"][number]) => {
    if (!confirm(`Delete route “${r.name}” permanently? Its ${r.points} stop${r.points === 1 ? "" : "s"} and trip history are deleted; ${r.learners} rider manifest entr${r.learners === 1 ? "y is" : "ies are"} removed. This cannot be undone.`)) return;
    start(async () => {
      const res = await deleteRouteAction({ id: r.id });
      say(res.ok, res.ok ? `Route “${r.name}” deleted.` : (res.error ?? "Could not delete the route"));
      if (res.ok) router.refresh();
    });
  };

  const editBus = (b: TransportData["buses"][number]) => {
    setBEditId(b.id); setBReg(b.reg_no); setBCap(String(b.capacity)); setBRoute(b.route_name ? (routes.find((r) => r.name === b.route_name)?.id ?? "") : "");
    setBusKey((k) => k + 1);
    document.querySelector("#bus-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const removeBus = (b: TransportData["buses"][number]) => {
    if (!confirm(`Delete bus “${b.reg_no}” permanently? Its trip history is deleted. This cannot be undone.`)) return;
    start(async () => {
      const res = await deleteBusAction({ id: b.id });
      say(res.ok, res.ok ? `Bus “${b.reg_no}” deleted.` : (res.error ?? "Could not delete the bus"));
      if (res.ok) router.refresh();
    });
  };

  const saveRoute = async (): Promise<string | null | { error: string }> => {
    const r = await upsertRouteAction({ id: rEditId ?? undefined, name: rName.trim(), feeTermCents: rFee ? Math.round(Number(rFee) * 100) : 0 });
    if (!r.ok) return { error: r.error ?? "Could not save the route" };
    const text = rEditId ? "Route updated." : "Route saved.";
    say(true, text);
    setRName(""); setRFee(""); setREditId(null); setRouteKey((k) => k + 1);
    router.refresh();
    return text;
  };

  const saveBus = async (): Promise<string | null | { error: string }> => {
    const r = await upsertBusAction({ id: bEditId ?? undefined, regNo: bReg.trim(), capacity: Number(bCap) || 0, routeId: bRoute || null });
    if (!r.ok) return { error: r.error ?? "Could not save the bus" };
    const text = bEditId ? "Bus updated." : "Bus saved.";
    say(true, text);
    setBReg(""); setBEditId(null); setBCap("30"); setBRoute(""); setBusKey((k) => k + 1);
    router.refresh();
    return text;
  };

  const addStop = async (): Promise<string | null | { error: string }> => {
    const r = await addStopAction({ routeId: stopRoute, name: stopName.trim(), pickupAt: stopAt || null });
    if (!r.ok) return { error: r.error ?? "Could not add the stop" };
    const text = `Stop “${stopName.trim()}” added.`;
    say(true, text);
    setStopName(""); setStopAt(""); setStopKey((k) => k + 1);
    router.refresh();
    return text;
  };

  const markTrip = async (): Promise<string | null | { error: string }> => {
    const route = buses.find((b) => b.id === tripBus)?.route_name;
    const r = routes.find((x) => x.name === route);
    if (!tripBus || !r) return { error: "Pick a bus assigned to a route." };
    const res = await runTripAction({ busId: tripBus, routeId: r.id, direction: tripDir, done: tripDone });
    if (!res.ok) return { error: res.error ?? "Could not log the trip" };
    const text = `Trip logged (${tripDir.toUpperCase()}${tripDone ? ", done" : ", ran"}).`;
    say(true, text);
    setTripKey((k) => k + 1);
    router.refresh();
    return text;
  };

  return (
    <div className="grid gap-s4">
      {msg ? (
        <p role="status" className={`rounded-sm border px-3 py-2 text-[12.5px] font-semibold ${msg.ok ? "border-ok/30 bg-ok-bg text-ok" : "border-danger/30 bg-danger-bg text-danger"}`}>
          {msg.text}
        </p>
      ) : null}

      <Card>
        <CardHead title="Routes" sub="Term fee rides Money as a levy — never cash at the gate." />
        {routes.length === 0 ? (
          <EmptyState title="No routes yet" body="Add the first route — name and term fee per rider." />
        ) : (
          <div className="flex flex-col divide-y divide-border px-s5 pb-s4">
            {routes.map((r) => (
              <RouteRow key={r.id} route={r} onMsg={(m, ok = true) => say(ok, m)} onEdit={() => editRoute(r)} onDelete={() => removeRoute(r)} />
            ))}
          </div>
        )}
        <div id="route-form" className="border-t border-border p-s5">
          <Wizard
            key={routeKey}
            doneTitle={rEditId ? "Route updated" : "Route saved"}
            doneHint="Riders on this route are billed the term fee through Money."
            renderDoneActions={() => <Button size="sm" onClick={() => { setREditId(null); setRName(""); setRFee(""); setRouteKey((k) => k + 1); }}>{rEditId ? "Add another route" : "Add another route"}</Button>}
            steps={[
              {
                title: "Route",
                hint: "Give the route a clear name.",
                content: <Field label="Route name *"><input className={INPUT} placeholder="e.g. Kilimani AM" value={rName} onChange={(e) => setRName(e.target.value)} /></Field>,
                validate: () => (rName.trim().length < 2 ? "Route name needs at least 2 characters." : null),
                answers: [{ label: "Route", value: rName }],
              },
              {
                title: "Term fee",
                hint: "Fee per rider each term (KSh). Use 0 for a free route.",
                content: <Field label="Term fee per rider (KSh)"><input type="number" min={0} className={INPUT} placeholder="2500" value={rFee} onChange={(e) => setRFee(e.target.value)} /></Field>,
                validate: () => (rFee !== "" && Number(rFee) < 0 ? "Fee cannot be negative." : null),
                answers: [{ label: "Term fee", value: rFee ? `KSh ${rFee}` : "KSh 0" }],
              },
            ]}
            onConfirm={saveRoute}
          />
        </div>
        <div className="border-t border-border p-s5">
          <p className="mb-s2 text-[12px] font-semibold text-ink-700">Add a pickup stop</p>
          <Wizard
            key={stopKey}
            doneTitle="Stop added"
            doneHint="Drivers see it on the route manifest."
            renderDoneActions={() => <Button size="sm" onClick={() => setStopKey((k) => k + 1)}>Add another stop</Button>}
            steps={[
              {
                title: "Route",
                hint: "Which route does this stop belong to?",
                content: (
                  <SelectMenu
                    value={stopRoute}
                    onChange={setStopRoute}
                    options={routes.map((r) => ({ value: r.id, label: r.name }))}
                    ariaLabel="Route"
                    placeholder="Choose route"
                  />
                ),
                validate: () => (!stopRoute ? "Choose a route." : null),
                answers: [{ label: "Route", value: routes.find((r) => r.id === stopRoute)?.name ?? "—" }],
              },
              {
                title: "Stop",
                hint: "Name the stop and the pickup time.",
                content: (
                  <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
                    <Field label="Stop name *"><input className={INPUT} placeholder="e.g. Gitanga Road" value={stopName} onChange={(e) => setStopName(e.target.value)} /></Field>
                    <Field label="Pickup time"><input type="time" className={INPUT} value={stopAt} onChange={(e) => setStopAt(e.target.value)} /></Field>
                  </div>
                ),
                validate: () => (stopName.trim().length < 2 ? "Stop name needs at least 2 characters." : null),
                answers: [{ label: "Stop", value: stopName }, { label: "Pickup", value: stopAt || "—" }],
              },
            ]}
            onConfirm={addStop}
          />
        </div>
      </Card>

      <Card>
        <CardHead title="Buses & trips" sub="Assign a bus to a route; log the AM/PM run." />
        {buses.length === 0 ? (
          <p className="p-s5 text-sm text-muted">No buses yet.</p>
        ) : (
          <div className="flex flex-col divide-y divide-border px-s5 pb-s4">
            {buses.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span>
                  <span className="font-mono font-semibold text-ink-950">{b.reg_no}</span>
                  <span className="ml-2 text-xs text-muted">{b.capacity} seats · {b.route_name ?? "unassigned"}</span>
                </span>
                <span className="flex items-center gap-s3">
                  <button type="button" className="text-xs text-muted underline-offset-2 hover:text-ink-950 hover:underline" onClick={() => editBus(b)}>Edit</button>
                  <button type="button" className="text-xs text-muted underline-offset-2 hover:text-danger hover:underline" onClick={() => removeBus(b)}>Delete</button>
                </span>
              </div>
            ))}
          </div>
        )}
        <div id="bus-form" className="border-t border-border p-s5">
          <Wizard
            key={busKey}
            doneTitle={bEditId ? "Bus updated" : "Bus saved"}
            doneHint="You can log its runs below."
            renderDoneActions={() => <Button size="sm" onClick={() => { setBEditId(null); setBReg(""); setBCap("30"); setBRoute(""); setBusKey((k) => k + 1); }}>Add another bus</Button>}
            steps={[
              {
                title: "Bus",
                hint: "Registration plate and seat count.",
                content: (
                  <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
                    <Field label="Registration *"><input className={INPUT} placeholder="e.g. KDA 001X" value={bReg} onChange={(e) => setBReg(e.target.value)} /></Field>
                    <Field label="Seats *"><input type="number" min={1} max={120} className={INPUT} value={bCap} onChange={(e) => setBCap(e.target.value)} /></Field>
                  </div>
                ),
                validate: () => (bReg.trim().length < 3 ? "Registration needs at least 3 characters." : Number(bCap) < 1 ? "Seats must be at least 1." : null),
                answers: [{ label: "Bus", value: bReg }, { label: "Seats", value: bCap }],
              },
              {
                title: "Route",
                hint: "Assign the bus to a route, or leave it unassigned.",
                content: (
                  <SelectMenu
                    value={bRoute}
                    onChange={setBRoute}
                    options={[{ value: "", label: "Unassigned" }, ...routes.map((r) => ({ value: r.id, label: r.name }))]}
                    ariaLabel="Route"
                  />
                ),
                answers: [{ label: "Route", value: routes.find((r) => r.id === bRoute)?.name ?? "Unassigned" }],
              },
            ]}
            onConfirm={saveBus}
          />
        </div>
        <div className="border-t border-border p-s5">
          <p className="mb-s2 text-[12px] font-semibold text-ink-700">Log today's run</p>
          <Wizard
            key={tripKey}
            doneTitle="Trip logged"
            doneHint="The trip log and driver dashboard are updated."
            renderDoneActions={() => <Button size="sm" onClick={() => setTripKey((k) => k + 1)}>Log another trip</Button>}
            steps={[
              {
                title: "Bus",
                hint: "Pick a bus that is assigned to a route.",
                content: (
                  <SelectMenu
                    value={tripBus}
                    onChange={setTripBus}
                    options={buses.filter((b) => b.route_name).map((b) => ({ value: b.id, label: `${b.reg_no} → ${b.route_name}` }))}
                    ariaLabel="Bus"
                    placeholder="Choose bus"
                  />
                ),
                validate: () => (!tripBus ? "Choose a bus." : null),
                answers: [{ label: "Bus", value: buses.find((b) => b.id === tripBus)?.reg_no ?? "—" }],
              },
              {
                title: "Run",
                hint: "Morning or afternoon, and has the run finished?",
                content: (
                  <div className="grid gap-3">
                    <div className="flex gap-2">
                      {(["am", "pm"] as const).map((d) => (
                        <button key={d} type="button" aria-pressed={tripDir === d} onClick={() => setTripDir(d)}
                          className={`min-h-[44px] flex-1 rounded-sm border px-3 text-[13px] font-semibold ${tripDir === d ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-ink-700"}`}>
                          {d === "am" ? "Morning (AM)" : "Afternoon (PM)"}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      {([true, false] as const).map((v) => (
                        <button key={String(v)} type="button" aria-pressed={tripDone === v} onClick={() => setTripDone(v)}
                          className={`min-h-[44px] flex-1 rounded-sm border px-3 text-[13px] font-semibold ${tripDone === v ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-ink-700"}`}>
                          {v ? "Done" : "Ran (not finished)"}
                        </button>
                      ))}
                    </div>
                  </div>
                ),
                answers: [{ label: "Run", value: `${tripDir.toUpperCase()} · ${tripDone ? "Done" : "Ran"}` }],
              },
            ]}
            onConfirm={markTrip}
          />
        </div>
      </Card>

      <Card className="xl:col-span-2">
        <CardHead title="Trip log" sub="Last 20 runs — the driver dashboard reads the same rows." />
        {trips.length === 0 ? (
          <p className="p-s5 text-sm text-muted">No trips logged yet.</p>
        ) : (
          <div className="flex flex-col divide-y divide-border px-s5 pb-s4">
            {trips.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center gap-s2 py-2 text-sm">
                <span className="w-24 font-mono text-[11px] text-muted">{t.ran_on}</span>
                <StatusPill tone={t.direction === "am" ? "ok" : "warn"}>{t.direction.toUpperCase()}</StatusPill>
                <span className="font-semibold text-ink-950">{t.route_name}</span>
                <span className="font-mono text-xs text-muted">{t.reg_no}</span>
                <StatusPill tone={t.done ? "ok" : "neutral"}>{t.done ? "done" : "ran"}</StatusPill>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function RouteRow({
  route, onMsg, onEdit, onDelete,
}: {
  route: TransportData["routes"][number];
  onMsg: (m: string, ok?: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-s1 py-2.5 text-sm">
      <div className="flex items-center justify-between gap-s2">
        <span className="font-semibold text-ink-950">{route.name}</span>
        <span className="text-muted"><Money cents={route.fee_term_cents} className="text-[13px]" /> / term</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-s2">
        <span className="text-xs text-muted">
          {route.learners} riders · {route.points} stops
          {!route.active ? <span className="ml-s2 font-semibold text-warn">off — hidden from manifests</span> : null}
        </span>
        <span className="flex items-center gap-s3">
          <button type="button" className="text-xs text-muted underline-offset-2 hover:text-ink-950 hover:underline" onClick={onEdit}>Edit</button>
          <button
            type="button"
            className="text-xs text-muted underline-offset-2 hover:text-ink-950 hover:underline"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await setRouteActiveAction({ id: route.id, active: !route.active });
                onMsg(
                  r.ok
                    ? route.active
                      ? route.name + " switched off — history kept."
                      : route.name + " is running again."
                    : r.error ?? "could not update",
                  r.ok,
                );
                if (r.ok) router.refresh();
              })
            }
          >
            {route.active ? "Switch off" : "Switch on"}
          </button>
          <button type="button" className="text-xs text-muted underline-offset-2 hover:text-danger hover:underline" onClick={onDelete}>Delete</button>
        </span>
      </div>
    </div>
  );
}
