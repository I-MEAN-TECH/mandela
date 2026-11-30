import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "For schools",
  description: "A founder-assisted pilot for Kenyan schools exploring clearer learner, attendance, and fee records.",
};

export default function ForSchoolsPage() {
  return (
    <>
      <header className="border-b border-paper-300 bg-paper-50">
        <div className="mx-auto max-w-5xl px-s5 py-s8">
          <p className="microlabel">For schools</p>
          <h1 className="display-brand mt-3 max-w-[26ch] text-ink-950">Build a school record staff <em>can check together.</em></h1>
          <p className="mt-s4 max-w-[58ch] text-[15.5px] leading-relaxed text-muted">
            Mandela is being prepared for a small, supported pilot with Kenyan schools. The first focus is a learner register, daily attendance, and a fee record that the school can review against its own source records.
          </p>
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl gap-s7 px-s5 py-s8 md:grid-cols-2">
        <section>
          <h2 className="display text-[24px] text-ink-950">What the pilot will check</h2>
          <ul className="mt-s4 grid gap-3">
            <Bullet title="Learner records" body="Review a sample import and reconcile counts before deciding whether to use school data." />
            <Bullet title="Teacher attendance" body="Try the class roll on the school’s usual phone and network. Check corrections and save feedback." />
            <Bullet title="Fee records" body="Record agreed examples, review receipts and statements, and compare totals with the school’s approved figures." />
            <Bullet title="Staff support" body="Work with a small group and record where training or help is still needed." />
          </ul>
        </section>

        <section className="rounded border border-paper-300 bg-paper-50 p-s5">
          <h2 className="display text-[24px] text-ink-950">Supported setup, before live data</h2>
          <p className="mt-s4 text-[14px] leading-relaxed text-muted">
            The first schools will be onboarded with the founder. We will agree the workflows, source files, access roles, support route, data handling, and pilot terms before using real learner records.
          </p>
          <p className="mt-s3 text-[14px] leading-relaxed text-muted">
            Pilot enrollment is not open yet. Public contact details and pricing will be published only after they are confirmed.
          </p>
          <Link href="/pricing" className="mt-s4 inline-flex min-h-12 items-center font-semibold text-pine-700 underline underline-offset-4">How the pilot works</Link>
        </section>
      </div>
    </>
  );
}

function Bullet({ title, body }: { title: string; body: string }) {
  return <li className="rounded border border-paper-300 bg-surface px-4 py-3.5"><p className="text-[14px] font-semibold text-ink-950">{title}</p><p className="mt-1 text-[13px] leading-relaxed text-muted">{body}</p></li>;
}
