"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, CardHead, SelectMenu, Wizard } from "@mandela/ui";
import { notifyToast } from "@/components/ToastHost";
import { setMealAction, takeHeadCountAction } from "@/lib/api";

const INPUT = "h-11 w-full rounded-sm border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-primary";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-ink-700">{label}</span>
      {children}
    </label>
  );
}

/** Mess menu board — pick day and meal, write the dishes, review and save. */
export function MenuBoard({
  weekStart,
  menu,
  dayNames,
  meals,
}: {
  weekStart: string;
  menu: { day: number; meal: string; items: string }[];
  dayNames: string[];
  meals: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [key, setKey] = useState(0);
  const [day, setDay] = useState("1");
  const [meal, setMeal] = useState("lunch");
  const [items, setItems] = useState("");
  const existing = menu.find((m) => m.day === Number(day) && m.meal === meal);

  async function save() {
    return new Promise<string | null | { error: string }>((resolve) => {
      start(async () => {
        const r = await setMealAction({ weekStart, day: Number(day), meal, items: items.trim() });
        if (!r.ok) return resolve({ error: r.error ?? "Failed" });
        const text = `${dayNames[Number(day) - 1]} ${meal} saved.`;
        notifyToast({ title: "Menu saved", body: text, tone: "ok" });
        setItems("");
        setKey((k) => k + 1);
        router.refresh();
        resolve(text);
      });
    });
  }

  return (
    <Card>
      <CardHead title="This week's menu" sub="Pick a day and meal, write the dishes. The kitchen and guardians see the same board." />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-[12.5px]">
          <thead>
            <tr>
              <th className="microlabel py-2 pr-2 text-left">Day</th>
              {meals.map((m) => <th key={m} className="microlabel py-2 pr-2 text-left">{m}</th>)}
            </tr>
          </thead>
          <tbody>
            {dayNames.map((d, i) => (
              <tr key={d} className={(i + 1) === new Date().getDay() ? "bg-primary-soft" : ""}>
                <td className="py-2 pr-2 font-semibold text-ink-950">{d}</td>
                {meals.map((m) => (
                  <td key={m} className="py-2 pr-2 text-ink-700">
                    {menu.find((x) => x.day === i + 1 && x.meal === m)?.items ?? <span className="text-ink-300">—</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-s4 border-t border-border pt-s3">
        <Wizard
          key={key}
          doneTitle="Menu saved"
          doneHint="The kitchen and guardians see the new menu."
          renderDoneActions={() => <Button size="sm" onClick={() => setKey((k) => k + 1)}>Edit another meal</Button>}
          steps={[
            {
              title: "Day & meal",
              hint: "Which meal are you planning?",
              content: (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Day">
                    <SelectMenu value={day} onChange={(v) => { setDay(v); setItems(""); }} options={dayNames.map((d, i) => ({ value: String(i + 1), label: d }))} ariaLabel="Day" />
                  </Field>
                  <Field label="Meal">
                    <SelectMenu value={meal} onChange={(v) => { setMeal(v); setItems(""); }} options={meals.map((m) => ({ value: m, label: m }))} ariaLabel="Meal" />
                  </Field>
                </div>
              ),
              answers: [{ label: "Day", value: dayNames[Number(day) - 1] ?? day }, { label: "Meal", value: meal }],
            },
            {
              title: "Dishes",
              hint: existing ? `Current menu: ${existing.items}. Write the new dishes to replace it.` : "Write what will be served.",
              content: (
                <Field label="Dishes *">
                  <input className={INPUT} value={items} onChange={(e) => setItems(e.target.value)} placeholder="e.g. Beans, chapati, cabbage" maxLength={300} />
                </Field>
              ),
              validate: () => (items.trim().length === 0 ? "Write what will be served." : null),
              answers: [{ label: "Dishes", value: items }],
            },
          ]}
          onConfirm={save}
        />
      </div>
    </Card>
  );
}

/** Head-count board — count heads per meal; the cook draws stock against this number. */
export function HeadCountBoard({
  weekStart,
  counts,
  meals,
}: {
  weekStart: string;
  counts: { meal_day: string; meal: string; head_count: number }[];
  meals: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [key, setKey] = useState(0);
  const [meal, setMeal] = useState("lunch");
  const [count, setCount] = useState("");
  const [note, setNote] = useState("");
  const today = new Date().toISOString().slice(0, 10);

  async function save() {
    return new Promise<string | null | { error: string }>((resolve) => {
      start(async () => {
        const r = await takeHeadCountAction({ mealDay: today, meal, headCount: Number(count), note: note || undefined });
        if (!r.ok) return resolve({ error: r.error ?? "Failed" });
        const text = `${count} counted for ${meal}.`;
        notifyToast({ title: "Head-count saved", body: text, tone: "ok" });
        setCount(""); setNote(""); setKey((k) => k + 1);
        router.refresh();
        resolve(text);
      });
    });
  }

  return (
    <Card>
      <CardHead title="Head-count" sub="Count heads per meal — the cook draws stock against this number." />
      <div className="flex flex-wrap gap-1.5">
        {meals.map((m) => {
          const c = counts.find((x) => x.meal_day === today && x.meal === m);
          return (
            <span key={m} className={`rounded-pill px-3 py-1 text-[12px] font-semibold ${c ? "bg-primary-soft text-primary" : "bg-paper-100 text-muted"}`}>
              {m}: {c ? c.head_count : "—"}
            </span>
          );
        })}
      </div>
      <div className="mt-s4 border-t border-border pt-s3">
        <Wizard
          key={key}
          doneTitle="Head-count saved"
          doneHint="The kitchen can draw stock against this count."
          renderDoneActions={() => <Button size="sm" onClick={() => setKey((k) => k + 1)}>Count another meal</Button>}
          steps={[
            {
              title: "Meal",
              hint: "Which meal are you counting?",
              content: <SelectMenu value={meal} onChange={setMeal} options={meals.map((m) => ({ value: m, label: m }))} ariaLabel="Meal" />,
              answers: [{ label: "Meal", value: meal }],
            },
            {
              title: "Count",
              hint: "How many learners ate?",
              content: (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Heads *"><input type="number" min={0} className={INPUT} value={count} onChange={(e) => setCount(e.target.value)} inputMode="numeric" /></Field>
                  <Field label="Stock drawn (optional)"><input className={INPUT} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></Field>
                </div>
              ),
              validate: () => (!Number.isFinite(Number(count)) || Number(count) < 0 || count === "" ? "Enter the number of heads." : null),
              answers: [{ label: "Heads", value: count }, { label: "Note", value: note || "—" }],
            },
          ]}
          onConfirm={save}
        />
      </div>
      <p className="mt-2 text-[11.5px] text-muted">Week of {weekStart}. Yesterday's counts stay on the ledger — never overwritten, only superseded.</p>
    </Card>
  );
}
