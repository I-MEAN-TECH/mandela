import Link from "next/link";

export type PeopleNavItem = {
  href: string;
  label: string;
  desc: string;
  roles: "all" | "leaders" | "admissions" | "conduct";
};

export const PEOPLE_NAV_ITEMS: PeopleNavItem[] = [
  { href: "/app/people", label: "Overview", desc: "Roll health, class chart, and quick links.", roles: "all" },
  { href: "/app/people/staff", label: "Staff register", desc: "Contacts, TSC/ID, and active status.", roles: "leaders" },
  { href: "/app/people/learners", label: "Learners", desc: "Search by admission number, class, or status.", roles: "all" },
  { href: "/app/people/admissions", label: "Admissions", desc: "Family inquiries and enrollment progress.", roles: "admissions" },
  { href: "/app/people/guardians", label: "Guardians", desc: "Family contacts and communication consent.", roles: "leaders" },
  { href: "/app/people/exam-entries", label: "Exam entries", desc: "KEMIS and identity readiness.", roles: "leaders" },
  { href: "/app/people/hr", label: "HR & Leave", desc: "Leave requests and recorded days.", roles: "leaders" },
  { href: "/app/people/conduct", label: "Conduct", desc: "Welfare records with role-based access.", roles: "conduct" },
  { href: "/app/people/alumni", label: "Alumni", desc: "Graduated learners and mentor directory.", roles: "all" },
];

export function getVisiblePeopleNav(role?: string | null): PeopleNavItem[] {
  const isLeader = role === "admin" || role === "principal";
  return PEOPLE_NAV_ITEMS.filter((item) => {
    if (item.roles === "all") return true;
    if (item.roles === "leaders") return isLeader;
    if (item.roles === "admissions") return isLeader || role === "counter";
    if (item.roles === "conduct") return isLeader || role === "teacher";
    return false;
  });
}

export function PeopleSubNav({ activeHref, role }: { activeHref: string; role?: string | null }) {
  const items = getVisiblePeopleNav(role);
  return (
    <nav aria-label="People sections" className="flex flex-wrap items-center gap-1.5">
      {items.map((item) => {
        const active = item.href === activeHref;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-[36px] items-center whitespace-nowrap rounded-full px-3.5 text-[12.5px] font-semibold transition-colors sm:min-h-[32px] ${
              active
                ? "bg-pine-700 text-white"
                : "border border-border bg-surface text-ink-700 hover:bg-paper-100 hover:text-ink-950"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
