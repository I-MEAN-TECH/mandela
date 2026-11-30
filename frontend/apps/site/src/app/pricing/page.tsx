import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Pilot programme",
  description: "Learn how Mandela is preparing for a small, founder-assisted school pilot in Kenya.",
};

export default function PilotPage() {
  return (
    <>
      <header className="border-b border-paper-300 bg-paper-50">
        <div className="mx-auto max-w-4xl px-s5 py-s8">
          <p className="microlabel">First school pilots</p>
          <h1 className="display-brand mt-3 text-ink-950">A school pilot, <em>built around your real work.</em></h1>
          <p className="mt-s4 max-w-[60ch] text-[15.5px] leading-relaxed text-muted">
            Mandela is preparing to work with a small group of Kenyan schools. The first pilot will focus on learner records, teacher attendance, and fee records, with setup and review supported by the Mandela team.
          </p>
        </div>
      </header>

      <div className="mx-auto grid max-w-4xl gap-s5 px-s5 py-s8 md:grid-cols-2">
        <section className="rounded border border-paper-300 bg-surface p-s5">
          <h2 className="display text-[22px] text-ink-950">What happens in a pilot</h2>
          <ol className="mt-s4 grid gap-s3 text-[14px] leading-relaxed text-ink-800">
            <li><b>1.</b> Agree the school’s first workflows, users, data, and success checks.</li>
            <li><b>2.</b> Configure the school space and review a sample import before any live learner data is loaded.</li>
            <li><b>3.</b> Train a small staff group, observe normal use, and fix issues together.</li>
          </ol>
        </section>
        <section className="rounded border border-paper-300 bg-paper-50 p-s5">
          <h2 className="display text-[22px] text-ink-950">Pricing and enrollment</h2>
          <p className="mt-s3 text-[14px] leading-relaxed text-muted">
            We have not set verified pilot pricing or opened enrollment. Scope, support, data handling, and any fee will be agreed in writing with each school before setup.
          </p>
          <p className="mt-s3 text-[14px] leading-relaxed text-muted">
            Self-serve registration is not available for school pilots yet. Please check back when the pilot contact channel is published.
          </p>
        </section>
      </div>
      <div className="mx-auto max-w-4xl px-s5 pb-s8">
        <Link href="/contact" className="inline-flex min-h-12 items-center rounded-pill border border-paper-400 px-6 font-semibold text-ink-900 hover:bg-paper-50">
          Pilot contact status
        </Link>
      </div>
    </>
  );
}
