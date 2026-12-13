"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, CardHead, StatusPill } from "@mandela/ui";
import { importLearnersCsvAction, type CsvImportResult } from "@/lib/api";
import { CsvFilePicker } from "@/components/CsvFilePicker";
import { notifyToast } from "@/components/ToastHost";

const TEMPLATE =
  "admission_no,first_name,middle_name,last_name,gender,dob,class,stream,guardian_name,guardian_phone,guardian_email,boarding\n" +
  "ADM-021,Amina,,Wanjiru,F,2013-04-12,G7B,,Grace Wanjiru,254711000111,grace@example.com,false\n" +
  ",Brian,Otis,Omondi,M,2012-09-30,G8A,,Grace Otieno,0722 555 666,,true\n";

export function ImportClient() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [csv, setCsv] = useState("");
  const [res, setRes] = useState<CsvImportResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const runText = (text: string, filename?: string | null) => {
    setErr(null);
    setRes(null);
    if (text.trim().split(/\r?\n/).length < 2) {
      const msg = "That file needs a header row plus at least one learner row.";
      setErr(msg);
      notifyToast({ tone: "danger", title: "Invalid CSV", body: msg });
      return;
    }
    start(async () => {
      const r = await importLearnersCsvAction(text, filename);
      if (r && ("error" in r || !r)) {
        const msg = typeof r === "object" && r && "error" in r ? String(r.error) : "Import failed.";
        setErr(msg);
        notifyToast({ tone: "danger", title: "Import failed", body: msg });
      } else if (r) {
        const result = r as CsvImportResult;
        setRes(result);
        notifyToast({
          tone: result.ok ? "ok" : "warn",
          title: "Learner CSV imported",
          body: `${result.created} created, ${result.updated} updated, ${result.siblingsLinked} sibling links.`,
        });
        router.refresh();
      }
    });
  };

  const run = () => runText(csv);

  return (
    <Card>
      <CardHead
        title="Bulk import (CSV)"
        sub="Upload a school export file or paste rows. Existing admission numbers update in place; matching guardian phones link siblings automatically."
        action={
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => runText(TEMPLATE, "sample-data.csv")}
            className="min-h-[36px] whitespace-nowrap sm:min-h-[32px]"
          >
            Try sample data
          </Button>
        }
      />
      <div className="flex flex-col gap-3">
        <CsvFilePicker
          onFile={(text, filename) => runText(text, filename)}
          loading={pending}
          templateText={TEMPLATE}
          templateName="learner-import-template.csv"
          label="Upload a CSV file"
          sub="Click to browse, or drop the school's export here"
        />

        <details className="rounded-[10px] border border-border bg-paper-50 px-3.5 py-2.5">
          <summary className="cursor-pointer text-[12.5px] font-semibold text-ink-950">Or paste rows instead</summary>
          <textarea
            className="mt-2 min-h-[110px] w-full rounded-[10px] border border-border bg-surface px-3 py-2 font-mono text-[12px] text-ink-950 outline-none focus:border-ink-950"
            placeholder={
              "admission_no,first_name,last_name,gender,dob,class,guardian_name,guardian_phone,boarding\nADM-021,Amina,Wanjiru,F,2013-04-12,G7B,Grace Wanjiru,254711000111,false"
            }
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
          />
          <div className="mt-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={pending}
              onClick={run}
              className="min-h-[36px] sm:min-h-[32px]"
            >
              {pending ? "Importing…" : "Import pasted rows"}
            </Button>
          </div>
        </details>

        {err ? (
          <p className="text-[12.5px] font-semibold text-danger" role="alert">
            {err}
          </p>
        ) : null}
        {res ? (
          <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-border bg-paper-50 px-3 py-2 text-[12.5px] text-ink-950">
            <StatusPill tone={res.ok ? "ok" : "warn"}>{res.ok ? "done" : "partial"}</StatusPill>
            <span>
              {res.created} created · {res.updated} updated · {res.skipped} skipped · {res.siblingsLinked} sibling links
            </span>
            {res.errors.slice(0, 5).map((e) => (
              <p key={e.line} className="w-full text-[11.5px] text-danger">
                Line {e.line}: {e.message}
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
