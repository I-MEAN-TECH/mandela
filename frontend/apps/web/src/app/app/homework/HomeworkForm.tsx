"use client";

import { useState, useTransition } from "react";
import { Button, SelectMenu, Wizard } from "@mandela/ui";
import { notifyToast } from "@/components/ToastHost";
import type { ClassRow } from "@/lib/api";

const INPUT = "h-11 w-full rounded-sm border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-primary";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-ink-700">{label}</span>
      {children}
    </label>
  );
}

/** Homework — a 3-step form: class & subject, task, check. */
export function HomeworkForm({
  classes,
  action,
}: {
  classes: ClassRow[];
  action: (input: { classId: number; subject: string; title: string; body: string; dueOn?: string }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [key, setKey] = useState(0);
  const [classId, setClassId] = useState(String(classes[0]?.id ?? ""));
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [, start] = useTransition();

  const className = classes.find((c) => String(c.id) === classId)?.name ?? "—";

  async function submit() {
    return new Promise<string | null | { error: string }>((resolve) => {
      start(async () => {
        const res = await action({ classId: Number(classId), subject: subject.trim(), title: title.trim(), body: body.trim(), dueOn: dueOn || undefined });
        if (!res.ok) return resolve({ error: res.error ?? "Failed to save" });
        const text = `"${title.trim()}" set for ${className}.`;
        notifyToast({ title: "Homework set", body: text, tone: "ok" });
        setSubject(""); setTitle(""); setBody(""); setDueOn("");
        resolve(text);
      });
    });
  }

  return (
    <Wizard
      key={key}
      doneTitle="Homework set"
      doneHint="Guardians get it on WhatsApp and it appears in the homework list."
      renderDoneActions={() => <Button size="sm" onClick={() => setKey((k) => k + 1)}>Set another</Button>}
      steps={[
        {
          title: "Class & subject",
          hint: "Who is this for, and which learning area?",
          content: (
            <div className="grid gap-3">
              <Field label="Class *">
                <SelectMenu
                  value={classId}
                  onChange={setClassId}
                  options={classes.map((c) => ({ value: String(c.id), label: c.name }))}
                  ariaLabel="Class"
                  placeholder="Choose class"
                />
              </Field>
              <Field label="Subject *"><input className={INPUT} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Mathematics" /></Field>
            </div>
          ),
          validate: () => (!classId ? "Choose a class." : subject.trim().length < 2 ? "Subject needs at least 2 characters." : null),
          answers: [{ label: "Class", value: className }, { label: "Subject", value: subject }],
        },
        {
          title: "Task",
          hint: "What should the learners do, and by when?",
          content: (
            <div className="grid gap-3">
              <Field label="Title *"><input className={INPUT} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Fractions worksheet 3" /></Field>
              <Field label="Instructions *"><textarea className="min-h-[100px] w-full rounded-sm border border-border bg-surface px-3 py-2 text-[13px] text-ink-950 outline-none focus:border-primary" value={body} onChange={(e) => setBody(e.target.value)} rows={3} /></Field>
              <Field label="Due date"><input type="date" className={INPUT} value={dueOn} onChange={(e) => setDueOn(e.target.value)} /></Field>
            </div>
          ),
          validate: () => (title.trim().length < 3 ? "Title needs at least 3 characters." : body.trim().length < 3 ? "Write the instructions." : null),
          answers: [{ label: "Title", value: title }, { label: "Instructions", value: body }, { label: "Due", value: dueOn || "No deadline" }],
        },
      ]}
      onConfirm={submit}
    />
  );
}
