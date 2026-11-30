import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Pilot data and terms",
  description: "How Mandela will agree privacy, data handling, and service terms before a school pilot begins.",
};

export default function LegalPage() {
  return (
    <div className="mx-auto max-w-3xl px-s5 py-s9">
      <p className="microlabel">Pilot data and terms</p>
      <h1 className="display-brand mt-3 text-ink-950">Clear terms <em>before school data.</em></h1>
      <p className="mt-s4 text-[14px] leading-relaxed text-muted">
        This page describes the preparation process. It is not a privacy notice, data-processing agreement, service-level promise, or legal advice. Those documents must be reviewed and agreed with each pilot school before any real learner data is loaded.
      </p>

      <section className="mt-s7 border-t border-paper-300 pt-s6">
        <h2 className="display text-[24px] text-ink-950">Before a pilot starts</h2>
        <ul className="mt-s4 grid gap-3 text-[13.5px] leading-relaxed text-ink-800">
          <Li>Identify the school’s purpose, data fields, users, and access roles for each agreed workflow.</Li>
          <Li>Agree the school and service responsibilities, retention, correction, export, deletion, and incident contacts in writing.</Li>
          <Li>Review required privacy steps with qualified Kenya advice and complete the school’s access and backup checks.</Li>
          <Li>Use synthetic or approved test data until the required security, privacy, and restore gates pass.</Li>
        </ul>
      </section>
      <p className="mt-s6 text-sm text-muted">Pilot enrollment is not open yet. See the <Link href="/contact" className="font-semibold underline">current contact status</Link>.</p>
    </div>
  );
}

function Li({ children }: { children: React.ReactNode }) {
  return <li className="flex gap-2.5"><span aria-hidden className="mt-0.5 text-primary">◆</span><span>{children}</span></li>;
}
