import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About Mandela",
  description: "The product goal and pilot approach behind Mandela school management software.",
};

export default function AboutPage() {
  return (
    <>
      <header className="border-b border-paper-300 bg-paper-50">
        <div className="mx-auto max-w-5xl px-s5 py-s8">
          <p className="microlabel">About Mandela</p>
          <h1 className="display-brand mt-3 max-w-[25ch] text-ink-950">School work deserves records <em>people can trust.</em></h1>
          <p className="mt-s4 max-w-[60ch] text-[15.5px] leading-relaxed text-muted">
            Mandela is being built for Kenyan schools that want one dependable place to manage learner information, attendance, and fees. That promise is a product goal, not a proven result yet.
          </p>
        </div>
      </header>
      <div className="mx-auto grid max-w-5xl gap-s7 px-s5 py-s8 md:grid-cols-2">
        <section>
          <h2 className="display text-[24px] text-ink-950">How we plan to start</h2>
          <ul className="mt-s4 grid gap-3">
            <Belief title="Start with real school work" body="Ask teachers, bursars, and school leaders to check the workflows they use every day." />
            <Belief title="Keep setup supported" body="Work directly with the first schools and review their setup before adding real records." />
            <Belief title="Expand from evidence" body="Add workflow depth when a school need, data-safety review, and acceptance check support it." />
          </ul>
        </section>
        <section className="rounded border border-paper-300 bg-paper-50 p-s5">
          <h2 className="display text-[24px] text-ink-950">What remains to prove</h2>
          <p className="mt-s4 text-[14px] leading-relaxed text-muted">
            The first school pilots must verify usability, record accuracy, access boundaries, data migration, parent communication, backups, and ongoing support. We will not present code presence as proof those checks have passed.
          </p>
          <Link href="/pricing" className="mt-s4 inline-flex min-h-12 items-center font-semibold text-pine-700 underline">Read the pilot plan</Link>
        </section>
      </div>
    </>
  );
}

function Belief({ title, body }: { title: string; body: string }) {
  return <li className="rounded border border-paper-300 bg-surface px-4 py-3.5"><p className="text-[14px] font-semibold text-ink-950">{title}</p><p className="mt-1 text-[13px] leading-relaxed text-muted">{body}</p></li>;
}
