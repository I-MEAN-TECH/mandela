import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "For teachers",
  description: "Teacher attendance is one of the workflows planned for Mandela's first supported school pilots.",
};

export default function ForTeachersPage() {
  return (
    <>
      <header className="border-b border-paper-300 bg-paper-50">
        <div className="mx-auto max-w-5xl px-s5 py-s8">
          <p className="microlabel">For teachers</p>
          <h1 className="display-brand mt-3 text-ink-950">A class roll that shows <em>what still needs a mark.</em></h1>
          <p className="mt-s4 max-w-[56ch] text-[15.5px] leading-relaxed text-muted">
            The current web build includes a class attendance flow with explicit present, late, absent, excused, and not-marked states. The first school pilots will check the flow on teachers’ usual phones and school networks.
          </p>
        </div>
      </header>
      <div className="mx-auto grid max-w-5xl gap-s4 px-s5 py-s8 md:grid-cols-3">
        <Benefit title="Choose the class" body="The teacher opens a class roll and sees the learners returned for that class." />
        <Benefit title="Mark each learner" body="Every learner needs an explicit status before the roll can be submitted." />
        <Benefit title="Check the save result" body="The screen distinguishes a confirmed save, a queued offline action, and an error." />
      </div>
      <section className="border-t border-paper-300 bg-paper-50">
        <div className="mx-auto max-w-3xl px-s5 py-s8 text-center">
          <h2 className="display text-[27px] text-ink-950">Pilot enrollment is <em>not open yet.</em></h2>
          <p className="mt-3 text-[14px] text-muted">The attendance flow still needs browser, device, and school workflow verification.</p>
          <Link href="/pricing" className="mt-s4 inline-flex min-h-12 items-center font-semibold text-pine-700 underline">Read the pilot plan</Link>
        </div>
      </section>
    </>
  );
}

function Benefit({ title, body }: { title: string; body: string }) {
  return <article className="border-t border-paper-300 pt-s4"><h2 className="display text-[18px] text-pine-700">{title}</h2><p className="mt-2 text-[13.5px] leading-relaxed text-muted">{body}</p></article>;
}
