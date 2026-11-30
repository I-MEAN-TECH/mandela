import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "For parents and guardians",
  description: "Parent access and school messaging will be verified with each Mandela pilot school before use.",
};

export default function ForParentsPage() {
  return (
    <>
      <header className="border-b border-paper-300 bg-paper-50">
        <div className="mx-auto max-w-5xl px-s5 py-s8">
          <p className="microlabel">For parents and guardians</p>
          <h1 className="display-brand mt-3 text-ink-950">School information should be <em>clear and correct.</em></h1>
          <p className="mt-s4 max-w-[56ch] text-[15.5px] leading-relaxed text-muted">
            Parent access and messages are not part of an open pilot yet. Each school must first confirm the records, account checks, consent, and communication channel it wants to use.
          </p>
        </div>
      </header>
      <div className="mx-auto grid max-w-5xl gap-s4 px-s5 py-s8 md:grid-cols-3">
        <Card title="The school confirms identity" body="A parent should use only the contact and learner link the school has checked." />
        <Card title="The school approves messages" body="Recipients, consent, message wording, and delivery results must be verified before messages are sent." />
        <Card title="Questions go to the school" body="Until a pilot channel is agreed, contact the school office using its existing official contact details." />
      </div>
      <div className="mx-auto max-w-5xl px-s5 pb-s8 text-sm text-muted">
        Mandela has not published a verified public parent support channel. <Link href="/legal" className="font-semibold underline">Read the pilot data preparation notes</Link>.
      </div>
    </>
  );
}

function Card({ title, body }: { title: string; body: string }) {
  return <article className="rounded border border-paper-300 bg-surface p-s4 shadow-1"><h2 className="display text-[17px] text-ink-950">{title}</h2><p className="mt-2 text-[13px] leading-relaxed text-muted">{body}</p></article>;
}
