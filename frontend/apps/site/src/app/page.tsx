import Link from "next/link";

export default function HomePage() {
  return (
    <>
      <section className="border-b border-paper-300 bg-paper-50">
        <div className="mx-auto grid max-w-6xl gap-s6 px-s5 py-s8 md:grid-cols-[1.15fr_1fr] md:items-center md:py-s9">
          <div>
            <p className="microlabel flex items-center gap-2.5"><span aria-hidden className="inline-block h-[1.5px] w-[22px] bg-primary" />For Kenyan schools</p>
            <h1 className="display-brand mt-s4 text-ink-950">Learner, attendance, and fee records <em>staff can trust.</em></h1>
            <p className="mt-s5 max-w-[52ch] text-[15.5px] leading-relaxed text-muted">
              Mandela is being prepared for a small group of supported school pilots. We are starting with everyday records teachers and bursars need to enter, review, and correct.
            </p>
            <Link href="/for-schools" className="mt-s5 inline-flex min-h-12 items-center rounded-pill bg-primary px-6 font-semibold text-on-primary hover:bg-primary-hover">Explore the school pilot</Link>
          </div>
          <div className="grid gap-s4 rounded border border-paper-300 bg-surface p-s5">
            <p className="microlabel">First pilot focus</p>
            <PilotItem title="Learner register" body="Review the school’s source records before any import." />
            <PilotItem title="Daily attendance" body="Mark a selected class and see which learners still need a status." />
            <PilotItem title="Fee records" body="Record payments with their proof and review the school ledger." />
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-s5 px-s5 py-s8 md:grid-cols-3">
        <Proof title="Start with one school" body="The first pilots will be supported directly. Setup and scope will be agreed with each school." />
        <Proof title="Check the real workflow" body="Teachers and bursars should try the work on their usual devices and compare records with school-approved examples." />
        <Proof title="Keep live data protected" body="Real learner data waits until security, privacy, and backup gates have been reviewed and passed." />
      </section>

      <section className="border-y border-paper-300 bg-paper-50">
        <div className="mx-auto grid max-w-6xl gap-s5 px-s5 py-s8 md:grid-cols-[1.2fr_1fr] md:items-center">
          <div>
            <p className="microlabel">Pilot enrollment</p>
            <h2 className="display mt-3 text-[30px] text-ink-950 md:text-[38px]">Preparing the <em>first cohort.</em></h2>
            <p className="mt-4 max-w-[50ch] text-[15px] leading-relaxed text-muted">Enrollment is not open and we have not published a confirmed contact channel or pilot price. Those details will be shared when ready.</p>
          </div>
          <Link href="/pricing" className="flex min-h-12 items-center justify-center rounded-pill border border-paper-400 px-6 font-semibold text-ink-900 hover:bg-surface">How the pilot is planned</Link>
        </div>
      </section>
    </>
  );
}

function PilotItem({ title, body }: { title: string; body: string }) {
  return <div className="border-t border-paper-200 pt-s3"><p className="display text-[17px] text-ink-950">{title}</p><p className="mt-1 text-[13px] leading-relaxed text-muted">{body}</p></div>;
}

function Proof({ title, body }: { title: string; body: string }) {
  return <article className="rounded border border-paper-300 bg-surface p-s4 shadow-1"><h2 className="display text-[17px] text-ink-950">{title}</h2><p className="mt-2 text-[13px] leading-relaxed text-muted">{body}</p></article>;
}
