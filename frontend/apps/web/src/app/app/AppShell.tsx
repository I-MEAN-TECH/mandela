"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MandelaMark, ViewToggle, viewScopeOf, readStoredView, cn } from "@mandela/ui";
import { SearchBox } from "@/components/SearchBox";
import { BellMenu } from "@/components/BellMenu";
import { ProfileMenu } from "@/components/ProfileMenu";
import { childrenForRole, iconForTab, labelForRoleTab, tabToHref } from "./navModules";
import { SyncBanner } from "@/components/SyncBanner";
import { ToastHost } from "@/components/ToastHost";
import { LogOut } from "lucide-react";
import { SubChips } from "./SubChips";
import { MobileNav } from "./MobileNav";

/** Per-section view (Cards ⇄ List): re-apply the user's stored choice on
    client navigations — the <main> element survives route changes, so the
    attribute must follow the section. (First paint is covered by the
    pre-paint bootstrap in the root layout.) */
function useViewMode() {
  const pathname = usePathname();
  const section = viewScopeOf(pathname);
  useEffect(() => {
    const stored = readStoredView(section);
    const main = document.querySelector("main");
    if (!main) return;
    if (stored === "list") {
      main.setAttribute("data-view", "list");
      main.setAttribute("data-viewscope", section);
    } else {
      main.removeAttribute("data-view");
      main.removeAttribute("data-viewscope");
    }
  }, [section]);
}

/**
 * AppShell — the reference frame: full-bleed white shell, edge to edge.
 * INSIDE it a sage sidebar (logo card, labeled nav with the active frame,
 * "Get Pro"-style card pinned at the bottom) and the content column with a
 * topbar (page title, search field, bell with dot, user chip). On phones the
 * desktop sidebar is replaced by a five-slot bottom bar and an all-sections menu.
 */

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function AppShell({
  schoolName,
  motto,
  logoPath,
  tabs,
  activeRole,
  userName,
  userMeta,
  principalHat = false,
  children,
}: {
  schoolName: string;
  motto?: string | null;
  logoPath: string | null;
  tabs: string[];
  activeRole: string;
  userName: string;
  userMeta: string;
  /** §5 — the admin also holds the Principal hat (shows both titles). */
  principalHat?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  useViewMode();
  // The full map is shown — the calm-IA law is that every main is visible;
  // 8 mains × 4-5 children fit the sidebar without scrolling.
  const shown = tabs.map((tab) => labelForRoleTab(tab, activeRole));
  const navigationItems = useMemo(() => shown.map((tab) => ({
    href: tabToHref(tab),
    label: tab,
    icon: iconForTab(tab),
    children: childrenForRole(tab, activeRole).map((child) => ({ ...child })),
  })), [shown, activeRole]);

  async function signOut() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  const isItemActive = (href: string, children?: { href: string }[]) => {
    if (href === "/app") return pathname === "/app";
    if (pathname === href || pathname.startsWith(`${href}/`)) return true;
    return Boolean(children?.some((c) => pathname === c.href || pathname.startsWith(`${c.href}/`)));
  };

  return (
    <div className="min-h-dvh bg-bg p-2 md:p-4">
      {/* SCHOOLHOUSE FLOATING SHELL — --p50 rounded 28px container on calm canvas */}
      <div className="mx-auto max-w-[1400px] rounded-[var(--radius-lg)] border border-border bg-paper-50 p-3 md:p-4">
        {/* TOP BAR — three pills in a row: logo left · nav center · user/utility right */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/app"
            className="flex items-center gap-2.5 rounded-pill border border-border bg-surface py-1.5 pl-2 pr-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink-950 text-accent">
              {logoPath ? (
                <MandelaMark path={logoPath} className="h-4 w-4" title={schoolName} />
              ) : (
                <span className="text-xs font-extrabold">{initials(schoolName)}</span>
              )}
            </span>
            <span className="truncate font-display text-[14px] font-bold tracking-[-0.01em] text-ink-950">
              {schoolName.split(/\s+/).slice(0, 2).join(" ")}
            </span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 rounded-pill border border-border bg-surface p-1.5 lg:flex"
          >
            {navigationItems.map((item) => {
              const active = isItemActive(item.href, item.children);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "whitespace-nowrap rounded-pill px-3.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2",
                    active ? "bg-ink-950 font-semibold text-bg" : "text-muted hover:bg-paper-100 hover:text-ink-950",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex min-w-0 items-center gap-2 rounded-pill border border-border bg-surface p-1.5 lg:ml-0">
            <span className="hidden xl:block">
              <ViewToggle scope={viewScopeOf(pathname)} />
            </span>
            <SearchBox />
            <BellMenu />
            <ProfileMenu name={userName} meta={userMeta} />
          </div>
        </header>

        {/* BODY — 64px vertical icon sidebar pill + main content */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[64px_minmax(0,1fr)]">
          <aside
            aria-label="Sections"
            className="sticky top-4 hidden flex-col items-center gap-2 self-start rounded-pill border border-border bg-surface px-2 py-3 md:flex"
          >
            {navigationItems.map((item) => {
              const active = isItemActive(item.href, item.children);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "grid h-10 w-10 place-items-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2",
                    active ? "bg-ink-950 text-accent" : "text-muted hover:bg-paper-100 hover:text-ink-950",
                  )}
                >
                  {item.icon}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={signOut}
              title="Sign out"
              aria-label="Sign out"
              className="mt-1 grid h-10 w-10 place-items-center rounded-full border-t border-border text-muted transition-colors hover:bg-paper-100 hover:text-ink-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
            >
              <LogOut aria-hidden size={16} strokeWidth={1.75} />
            </button>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="mb-3 flex flex-col gap-2">
              <SyncBanner />
              <SubChips role={activeRole} />
            </div>
            <main
              suppressHydrationWarning
              className="min-w-0 flex-1 pb-24 md:pb-4"
            >
              {children}
            </main>
          </div>
        </div>
      </div>
      <MobileNav tabs={shown} role={activeRole} />
      <ToastHost />
    </div>
  );
}
