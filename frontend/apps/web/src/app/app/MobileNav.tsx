"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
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
  const [expanded, setExpanded] = useState<string | null>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const quickTabs = tabs.slice(0, 4);

  const activeTabName = useMemo(() => {
    const found = tabs.find((tab) => {
      const href = tabToHref(tab);
      return isCurrentPath(href, pathname) || (NAV_CHILDREN[tab] ?? []).some((child) =>
        isCurrentPath(destination(href, child.href), pathname),
      );
    });
    return found ?? null;
  }, [pathname, tabs]);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    setExpanded(activeTabName);
    closeButtonRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        moreButtonRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, activeTabName]);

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
          className="animate-fade-in fixed inset-0 z-40 bg-ink-950/35 backdrop-blur-[2px] md:hidden"
        />
      ) : null}

      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-3 z-50 mx-auto max-w-md rounded-full border border-white/10 bg-ink-950/95 p-1.5 backdrop-blur-md md:hidden"
        style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <ul className="grid grid-cols-5 gap-1">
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
                  title={tab}
                  aria-current={isCurrentPath(href, pathname) ? "page" : active ? "location" : undefined}
                  className={`flex h-12 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${active ? "bg-white/15 text-accent" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
                >
                  <span className="grid h-5 w-5 place-items-center" aria-hidden="true">{iconForTab(tab)}</span>
                  <span className="sr-only">{tab}</span>
                </Link>
              </li>
            );
          })}
          <li className="min-w-0">
            <button
              ref={moreButtonRef}
              type="button"
              aria-label="More sections"
              title="More sections"
              aria-expanded={open}
              aria-controls={open ? "mobile-more-sections" : undefined}
              onClick={() => setOpen((value) => !value)}
              className={`flex h-12 w-full items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${open || moreCurrent ? "bg-white/15 text-accent" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
            >
              {open ? <X aria-hidden size={20} strokeWidth={1.9} /> : <Menu aria-hidden size={20} strokeWidth={1.9} />}
            </button>
          </li>
        </ul>
      </nav>

      {open ? (
        <section
          id="mobile-more-sections"
          role="dialog"
          aria-modal="true"
          aria-label="All school sections"
          className="animate-sheet-up fixed inset-x-3 z-50 mx-auto flex max-h-[72dvh] max-w-md flex-col overflow-hidden rounded-[24px] border border-border bg-surface md:hidden"
          style={{ bottom: "calc(5rem + max(0.75rem, env(safe-area-inset-bottom)))" }}
        >
          {/* Sheet handle + header */}
          <div className="shrink-0 border-b border-border px-4 pb-3 pt-2.5">
            <span aria-hidden className="mx-auto mb-2.5 block h-1 w-10 rounded-full bg-paper-300" />
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-bold leading-tight text-ink-950">Menu</h2>
                <p className="text-[12px] text-muted">Choose a section to navigate</p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close menu"
                onClick={() => {
                  setOpen(false);
                  moreButtonRef.current?.focus();
                }}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper-100 text-ink-950 transition-colors hover:bg-paper-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-2"
              >
                <X aria-hidden size={16} strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* Accordion sections */}
          <ul className="grid gap-2 overflow-y-auto p-3">
            {tabs.map((tab) => {
              const href = tabToHref(tab);
              const children = NAV_CHILDREN[tab] ?? [];
              const active = activeTabName === tab;
              const isOpen = expanded === tab;

              if (children.length === 0) {
                return (
                  <li key={`${tab}-${href}`}>
                    <Link
                      href={href}
                      aria-current={isCurrentPath(href, pathname) ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={`flex min-h-[52px] items-center gap-3 rounded-[14px] border px-3 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-2 ${
                        active
                          ? "border-ink-950 bg-ink-950 text-bg"
                          : "border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-[10px] ${
                          active ? "bg-white/15 text-accent" : "border border-border bg-surface text-ink-950"
                        }`}
                      >
                        {iconForTab(tab)}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{tab}</span>
                      {active ? <span className="h-2 w-2 rounded-full bg-accent" aria-hidden /> : null}
                    </Link>
                  </li>
                );
              }

              return (
                <li
                  key={`${tab}-${href}`}
                  className={`overflow-hidden rounded-[14px] border transition-colors ${
                    active ? "border-paper-400 bg-paper-50" : "border-border bg-paper-50"
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpanded((prev) => (prev === tab ? null : tab))}
                    className="flex min-h-[52px] w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-paper-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-2"
                  >
                    <span
                      aria-hidden="true"
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-[10px] ${
                        active ? "bg-ink-950 text-accent" : "border border-border bg-surface text-ink-950"
                      }`}
                    >
                      {iconForTab(tab)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-ink-950">{tab}</span>
                      <span className="block text-[11px] text-muted">{children.length} pages</span>
                    </span>
                    <ChevronDown
                      aria-hidden
                      size={16}
                      strokeWidth={2}
                      className={`shrink-0 text-muted transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {isOpen ? (
                    <div className="grid grid-cols-1 gap-1.5 border-t border-border bg-surface p-2">
                      {children.map((child) => {
                        const childHref = destination(href, child.href);
                        const childActive = isCurrentPath(childHref, pathname);
                        return (
                          <Link
                            key={`${child.label}-${childHref}`}
                            href={childHref}
                            aria-current={childActive ? "page" : undefined}
                            onClick={() => setOpen(false)}
                            className={`flex min-h-[44px] items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-2 ${
                              childActive
                                ? "bg-ink-950 font-semibold text-bg"
                                : "text-ink-950 hover:bg-paper-50"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`grid h-5 w-5 shrink-0 place-items-center ${
                                childActive ? "text-accent" : "text-muted"
                              }`}
                            >
                              {child.icon}
                            </span>
                            <span className="min-w-0 flex-1 truncate">{child.label}</span>
                          </Link>
                        );
                      })}
                    </div>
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
