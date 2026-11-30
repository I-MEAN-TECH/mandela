import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "School stories",
  description: "School stories will be published after pilots and school approval.",
};

export default function StoriesPage() {
  return (
    <div className="mx-auto max-w-3xl px-s5 py-s9">
      <p className="microlabel">Stories</p>
      <h1 className="display-brand mt-3 text-ink-950">
        True stories, <em>coming soon.</em>
      </h1>
      <p className="mt-s4 text-[15px] leading-relaxed text-muted">
        Mandela has not completed a school pilot yet, so there are no customer
        stories or outcome results to report. We will publish a school&apos;s
        experience only after its review and written approval.
      </p>
      <div className="mt-s6 rounded border border-paper-300 bg-surface p-s5">
        <p className="text-[14px] font-semibold text-ink-950">Pilot stories</p>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
          Pilot enrollment is not open. The first pilot scope, terms, and
          contact route must be confirmed before schools can join. Read the{" "}
          <Link href="/contact" className="font-semibold text-pine-700 underline decoration-paper-300 underline-offset-4 hover:decoration-primary">
            contact status
          </Link>
          .
        </p>
      </div>
      <Link href="/" className="mt-s6 inline-flex min-h-[48px] items-center text-[14px] font-semibold text-pine-700 underline decoration-paper-300 underline-offset-8 hover:decoration-primary">
        ← Back to the start
      </Link>
    </div>
  );
}
