"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { iconForTab, NAV_CHILDREN, tabToHref } from "./navModules";

function isCurrentPath(href: string, pathname: string): boolean {
  return (href.split(/[?#]/, 1)[0] ?? "") === pathname;
}

function destination(tabHref: string, childHref: string): string {
  return childHref.startsWith("#") ? `${tabHref}${childHref}` : childHref;
}

export function MobileNav({ tabs }: { tabs: string[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const firstSectionLinkRef = useRef<HTMLAnchorElement>(null);
  const quickTabs = tabs.slice(0, 4);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (open) firstSectionLinkRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        moreButtonRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const moreCurrent = useMemo(() => tabs.some((tab, index) => {
    if (index < 4) return false;
    const href = tabToHref(tab);
    return isCurrentPath(href, pathname) || (NAV_CHILDREN[tab] ?? []).some((child) =>
      isCurrentPath(destination(href, child.href), pathname),
    );
  }), [pathname, tabs]);

  return (
    <>
      {open ? (
        <button
          type="button"
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => {
            setOpen(false);
            moreButtonRef.current?.focus();
          }}
          className="fixed inset-0 z-40 bg-ink-950/25 md:hidden"
        />
      ) : null}

      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-surface px-1 pt-1.5 shadow-2 md:hidden"
        style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5 gap-1">
          {quickTabs.map((tab) => {
            const href = tabToHref(tab);
            const active = isCurrentPath(href, pathname) || (NAV_CHILDREN[tab] ?? []).some((child) =>
              isCurrentPath(destination(href, child.href), pathname),
            );
            return (
              <li key={`${tab}-${href}`} className="min-w-0">
                <Link
                  href={href}
                  aria-label={tab}
                  aria-current={isCurrentPath(href, pathname) ? "page" : active ? "location" : undefined}
                  className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded px-1 text-[10px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "bg-primary-soft text-primary" : "text-muted hover:bg-paper-50 hover:text-text"}`}
                >
                  <span className="grid h-5 w-5 place-items-center" aria-hidden="true">{iconForTab(tab)}</span>
                  <span className="max-w-full truncate">{tab}</span>
                </Link>
              </li>
            );
          })}
          <li className="min-w-0">
            <button
              ref={moreButtonRef}
              type="button"
              aria-label="More sections"
              aria-expanded={open}
              aria-controls={open ? "mobile-more-sections" : undefined}
              onClick={() => setOpen((value) => !value)}
              className={`flex min-h-12 w-full flex-col items-center justify-center gap-0.5 rounded px-1 text-[10px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${open || moreCurrent ? "bg-primary-soft text-primary" : "text-muted hover:bg-paper-50 hover:text-text"}`}
            >
              <Menu aria-hidden size={20} strokeWidth={1.75} />
              <span>More</span>
            </button>
          </li>
        </ul>
      </nav>

      {open ? (
        <section
          id="mobile-more-sections"
          aria-label="More school sections"
          className="fixed left-3 right-3 z-50 max-h-[65dvh] overflow-y-auto rounded border border-border bg-surface p-s3 shadow-2 md:hidden"
          style={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom))" }}
        >
          <h2 className="px-s2 pb-s2 text-sm font-semibold text-ink-950">All sections</h2>
          <ul className="grid gap-1">
            {tabs.map((tab, index) => {
              const href = tabToHref(tab);
              const children = NAV_CHILDREN[tab] ?? [];
              const active = isCurrentPath(href, pathname) || children.some((child) =>
                isCurrentPath(destination(href, child.href), pathname),
              );
              return (
                <li key={`${tab}-${href}`} className="rounded border-b border-paper-200 pb-1 last:border-0">
                  <Link
                    ref={index === 0 ? firstSectionLinkRef : undefined}
                    href={href}
                    aria-current={isCurrentPath(href, pathname) ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={`flex min-h-12 items-center gap-s3 rounded px-s3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "bg-primary-soft text-primary" : "text-text hover:bg-paper-50"}`}
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center" aria-hidden="true">{iconForTab(tab)}</span>
                    <span>{tab}</span>
                    {active ? <span className="ml-auto text-xs font-medium">Current section</span> : null}
                  </Link>
                  {children.length ? (
                    <ul className="ml-8 grid gap-0.5 border-l border-border pl-2">
                      {children.map((child) => {
                        const childHref = destination(href, child.href);
                        const childActive = isCurrentPath(childHref, pathname);
                        return (
                          <li key={`${child.label}-${childHref}`}>
                            <Link
                              href={childHref}
                              aria-current={childActive ? "location" : undefined}
                              onClick={() => setOpen(false)}
                              className={`flex min-h-12 items-center gap-s2 rounded px-s3 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${childActive ? "font-semibold text-primary" : "text-muted hover:bg-paper-50 hover:text-text"}`}
                            >
                              <span className="grid h-5 w-5 shrink-0 place-items-center" aria-hidden="true">{child.icon}</span>
                              <span>{child.label}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </>
  );
}
