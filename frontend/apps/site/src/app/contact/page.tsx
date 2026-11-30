import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pilot contact",
  description: "Current contact and enrollment status for Mandela school pilots.",
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-s5 py-s9">
      <p className="microlabel">Pilot contact</p>
      <h1 className="display-brand mt-3 text-ink-950">We’re preparing the <em>first school pilots.</em></h1>
      <p className="mt-s4 text-[15.5px] leading-relaxed text-muted">
        Enrollment is not open yet. We have not confirmed a public phone, WhatsApp, or email contact for pilot requests, so this page does not list placeholder details.
      </p>
      <section className="mt-s6 rounded border border-paper-300 bg-paper-50 p-s5">
        <h2 className="display text-[20px] text-ink-950">What will be agreed before setup</h2>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
          Each school will agree the pilot workflows, support contact, data handling, duration, and any fee in writing before staff or learner data is added.
        </p>
      </section>
    </div>
  );
}
