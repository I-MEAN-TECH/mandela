import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Product",
  description: "The first Mandela school pilot focuses on learner records, teacher attendance, and fee records.",
};

export default function ProductPage() {
  return (
    <>
      <header className="border-b border-paper-300 bg-paper-50">
        <div className="mx-auto max-w-5xl px-s5 py-s8">
          <p className="microlabel">Product direction</p>
          <h1 className="display-brand mt-3 text-ink-950">Start with the records <em>a school must trust.</em></h1>
          <p className="mt-s4 max-w-[60ch] text-[15.5px] leading-relaxed text-muted">
            Mandela is a school-management product in development. Its first supported pilot is intentionally focused; code for other modules does not mean every workflow is ready for school use.
          </p>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-s5 py-s8">
        <div className="grid gap-s4 md:grid-cols-3">
          <Section title="Learner records" text="Review a school source file, account for rows, and check the resulting register before real use." />
          <Section title="Teacher attendance" text="Select a class, mark every learner’s status, and see whether the save succeeded or needs attention." />
          <Section title="Fee records" text="Record a payment with method details and review it against the ledger and school-approved examples." />
        </div>
        <section className="mt-s7 rounded border border-paper-300 bg-paper-50 p-s5">
          <h2 className="display text-[23px] text-ink-950">Other modules</h2>
          <p className="mt-s3 max-w-[68ch] text-[14px] leading-relaxed text-muted">
            The codebase contains additional school-management areas. Their availability, permissions, accuracy, integrations, and fit for a particular school have not yet been verified for the pilot. They will be included only when a school need and readiness check support them.
          </p>
        </section>
        <section className="mt-s7 border-t border-paper-300 pt-s6">
          <h2 className="display text-[23px] text-ink-950">How pilots are planned</h2>
          <p className="mt-s3 max-w-[68ch] text-[14px] leading-relaxed text-muted">
            The first one to three schools will work with the founder on setup, sample import review, user access, training, and acceptance checks. No real learner data is loaded before security, privacy, and backup gates pass.
          </p>
          <Link href="/pricing" className="mt-s4 inline-flex min-h-12 items-center font-semibold text-pine-700 underline">Read pilot information</Link>
        </section>
      </div>
    </>
  );
}

function Section({ title, text }: { title: string; text: string }) {
  return <article className="rounded border border-paper-300 bg-surface p-s4"><h2 className="display text-[19px] text-ink-950">{title}</h2><p className="mt-2 text-[13.5px] leading-relaxed text-muted">{text}</p></article>;
}
