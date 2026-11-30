import { requireSession, requireBootstrap } from "@/lib/api";
import { ArrowRight } from "lucide-react";
import { SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import Link from "next/link";

/**
 * Operations hub — role-aware links to the existing school tools.
 */

/** Show each tool only to staff whose route already grants access. */
const MODULES = [
  {
    href: "/app/operations/library",
    title: "Library",
    desc: "Issue and return in two taps. Overdue chase list. Fines become levies — no desk cash.",
    roles: null,
  },
  {
    href: "/app/operations/consent",
    title: "Media consent",
    desc: "One row per guardian and learner — record the decision once, see it everywhere.",
    roles: ["admin", "principal", "counter", "teacher"],
  },
  {
    href: "/app/operations/vault",
    title: "Document vault",
    desc: "Issue official letters, templates, and certificates. Each issue is audited.",
    roles: ["admin", "principal", "bursar", "counter"],
  },
];

export default async function OperationsPage() {
  const me = await requireSession();
  if (!me) redirect("/login");
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  const role = me.principal.role ?? "";
  const visible = MODULES.filter((module) => !module.roles || module.roles.includes(role));

  return (
    <div className="flex flex-col gap-s6">
      <SerifHeader
        crumb={`${boot.school.name} / Operations`}
        title="The school beyond the classroom."
        sub="Open the school tool you need. The list follows your role."
      />

      <div className="grid gap-s3h sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((d) => (
          <Link
            key={d.href}
            href={d.href}
            className="group flex flex-col gap-s2 rounded-card border border-border bg-surface p-s5 transition-colors hover:border-pine-300 hover:bg-paper-50"
          >
            <span className="text-[15px] font-semibold text-ink-950">{d.title}</span>
            <span className="text-[13px] leading-relaxed text-ink-600">{d.desc}</span>
            <span className="mt-auto inline-flex items-center gap-1.5 pt-s2 text-[13px] font-semibold text-pine-700">
              Open{" "}
              <ArrowRight
                aria-hidden
                size={14}
                strokeWidth={2}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
