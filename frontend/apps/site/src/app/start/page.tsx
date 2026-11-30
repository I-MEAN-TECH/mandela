import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "School pilot information",
  description: "Read about the founder-assisted Mandela school pilot before enrollment opens.",
};

export default function StartPage() {
  return (
    <div className="mx-auto max-w-3xl px-s5 py-s9">
      <p className="microlabel">School pilot</p>
      <h1 className="display-brand mt-3 text-ink-950">We’re preparing <em>supported school setup.</em></h1>
      <p className="mt-s4 text-[15px] leading-relaxed text-muted">
        School enrollment is not open yet. The first schools will agree their users, learner data, attendance and fee workflows, support route, and pilot terms with Mandela before setup.
      </p>
      <div className="mt-s6 grid gap-s3">
        <Info title="School owner or lead" body="Review the pilot scope, data responsibilities, and setup checklist before the school commits." />
        <Info title="Teacher or bursar" body="The first workflow reviews will focus on class attendance and recording a payment with its supporting proof." />
        <Info title="Parent or guardian" body="Parent access and messaging will be tested only after the school confirms the channel, consent, and account flow." />
      </div>
      <p className="mt-s6 text-sm text-muted">No real learner information is needed to read these notes. See <Link href="/contact" className="font-semibold text-pine-700 underline">contact status</Link> or <Link href="/legal" className="font-semibold text-pine-700 underline">pilot data preparation</Link>.</p>
    </div>
  );
}

function Info({ title, body }: { title: string; body: string }) {
  return <section className="rounded border border-paper-300 bg-surface p-s4"><h2 className="text-[15px] font-semibold text-ink-950">{title}</h2><p className="mt-1 text-[13px] leading-relaxed text-muted">{body}</p></section>;
}
