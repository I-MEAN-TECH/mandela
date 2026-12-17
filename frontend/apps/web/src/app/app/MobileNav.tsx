"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronRight, Ellipsis, X } from "lucide-react";
import { childrenForRole, iconForTab, tabToHref } from "./navModules";

function isCurrentPath(href: string, pathname: string): boolean {
  return (href.split(/[?#]/, 1)[0] ?? "") === pathname;
}

function destination(tabHref: string, childHref: string): string {
  return childHref.startsWith("#") ? `${tabHref}${childHref}` : childHref;
}

export function MobileNav({ tabs, role }: { tabs: string[]; role: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [selectedTab, setSelectedTab] = useState<string | null>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const quickTabs = tabs.slice(0, 4);

  const activeTabName = useMemo(() => {
    const found = tabs.find((tab) => {
      const href = tabToHref(tab);
      return isCurrentPath(href, pathname) || childrenForRole(tab, role).some((child) =>
        isCurrentPath(destination(href, child.href), pathname),
      );
    });
    return found ?? null;
  }, [pathname, tabs, role]);

  useEffect(() => {
    setOpen(false);
    setSelectedTab(null);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (selectedTab) {
          setSelectedTab(null);
        } else {
          setOpen(false);
          moreButtonRef.current?.focus();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, selectedTab]);

  const moreCurrent = useMemo(() => tabs.some((tab, index) => {
    if (index < 4) return false;
    const href = tabToHref(tab);
    return isCurrentPath(href, pathname) || childrenForRole(tab, role).some((child) =>
      isCurrentPath(destination(href, child.href), pathname),
    );
  }), [pathname, tabs, role]);

  const selectedHref = selectedTab ? tabToHref(selectedTab) : null;
  const selectedChildren = selectedTab ? childrenForRole(selectedTab, role) : [];

  return (
    <>
      {open ? (
        <div
          aria-hidden="true"
          onClick={() => {
            setOpen(false);
            setSelectedTab(null);
            moreButtonRef.current?.focus();
          }}
          className="animate-fade-in fixed inset-0 z-40 bg-ink-950/35 backdrop-blur-[2px] md:hidden"
        />
      ) : null}

      {/* Floating dark pill bottom dock */}
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-3 z-50 mx-auto max-w-md rounded-full border border-white/10 bg-ink-950/95 p-1.5 backdrop-blur-md md:hidden"
        style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <ul className="grid grid-cols-5 gap-1">
          {quickTabs.map((tab) => {
            const href = tabToHref(tab);
            const active = isCurrentPath(href, pathname) || childrenForRole(tab, role).some((child) =>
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
              onClick={() => {
                setSelectedTab(null);
                setOpen((value) => !value);
              }}
              className={`flex h-12 w-full items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${open || moreCurrent ? "bg-white/15 text-accent" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
            >
              {open ? <X aria-hidden size={20} strokeWidth={1.9} /> : <Ellipsis aria-hidden size={20} strokeWidth={1.9} />}
            </button>
          </li>
        </ul>
      </nav>

      {/* Meta-style slide-up Menu sheet: 2-col module grid -> sub-page drill-down */}
      {open ? (
        <section
          id="mobile-more-sections"
          role="dialog"
          aria-modal="true"
          aria-label={selectedTab ? `${selectedTab} pages` : "All school sections"}
          className="animate-sheet-up fixed inset-x-3 z-50 mx-auto flex max-h-[75dvh] max-w-md flex-col overflow-hidden rounded-[24px] border border-border bg-surface md:hidden"
          style={{ bottom: "calc(5rem + max(0.75rem, env(safe-area-inset-bottom)))" }}
        >
          {/* Sheet handle + header */}
          <div className="shrink-0 border-b border-border px-4 pb-3 pt-2.5">
            <span aria-hidden className="mx-auto mb-2.5 block h-1 w-10 rounded-full bg-paper-300" />
            <div className="flex items-center justify-between gap-2">
              {selectedTab ? (
                <button
                  type="button"
                  onClick={() => setSelectedTab(null)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-paper-100 px-3 text-[13px] font-semibold text-ink-950 transition-colors hover:bg-paper-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-2"
                >
                  <ArrowLeft aria-hidden size={15} strokeWidth={2} />
                  <span>{selectedTab}</span>
                </button>
              ) : (
                <div>
                  <h2 className="text-[16px] font-bold leading-tight text-ink-950">Menu</h2>
                  <p className="text-[12px] text-muted">Tap a module to explore</p>
                </div>
              )}

              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close menu"
                onClick={() => {
                  setOpen(false);
                  setSelectedTab(null);
                  moreButtonRef.current?.focus();
                }}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper-100 text-ink-950 transition-colors hover:bg-paper-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-2"
              >
                <X aria-hidden size={16} strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* Content: Module grid OR selected module sub-pages */}
          {selectedTab && selectedHref ? (
            <div className="grid gap-2 overflow-y-auto p-3">
              <Link
                href={selectedHref}
                onClick={() => {
                  setOpen(false);
                  setSelectedTab(null);
                }}
                className="flex min-h-[48px] items-center justify-between gap-2 rounded-[14px] bg-ink-950 px-4 py-2.5 text-[13.5px] font-semibold text-bg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-2"
              >
                <span>Open {selectedTab}</span>
                <ArrowRight aria-hidden size={15} strokeWidth={2} />
              </Link>

              <ul className="grid gap-1.5">
                {selectedChildren.map((child) => {
                  const childHref = destination(selectedHref, child.href);
                  const childActive = isCurrentPath(childHref, pathname);
                  return (
                    <li key={`${child.label}-${childHref}`}>
                      <Link
                        href={childHref}
                        aria-current={childActive ? "page" : undefined}
                        onClick={() => {
                          setOpen(false);
                          setSelectedTab(null);
                        }}
                        className={`flex min-h-[48px] items-center gap-3 rounded-[14px] border px-3 py-2 text-[13.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-2 ${
                          childActive
                            ? "border-ink-950 bg-paper-100 font-bold text-ink-950"
                            : "border-border bg-paper-50 font-medium text-ink-950 hover:bg-paper-100"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] ${
                            childActive ? "bg-ink-950 text-accent" : "border border-border bg-surface text-ink-950"
                          }`}
                        >
                          {child.icon}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{child.label}</span>
                        <ChevronRight aria-hidden size={15} className="shrink-0 text-muted" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-2.5 overflow-y-auto p-3">
              {tabs.map((tab) => {
                const href = tabToHref(tab);
                const children = childrenForRole(tab, role);
                const active = activeTabName === tab;

                if (children.length === 0) {
                  return (
                    <li key={`${tab}-${href}`} className="min-w-0">
                      <Link
                        href={href}
                        aria-current={isCurrentPath(href, pathname) ? "page" : undefined}
                        onClick={() => {
                          setOpen(false);
                          setSelectedTab(null);
                        }}
                        className={`flex h-full min-h-[82px] flex-col justify-between rounded-[16px] border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-2 ${
                          active
                            ? "border-ink-950 bg-ink-950 text-bg"
                            : "border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`grid h-9 w-9 place-items-center rounded-[10px] ${
                            active ? "bg-white/15 text-accent" : "border border-border bg-surface text-ink-950"
                          }`}
                        >
                          {iconForTab(tab)}
                        </span>
                        <span className="mt-2 truncate text-[13.5px] font-bold">{tab}</span>
                      </Link>
                    </li>
                  );
                }

                return (
                  <li key={`${tab}-${href}`} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedTab(tab)}
                      className={`flex h-full min-h-[82px] w-full flex-col justify-between rounded-[16px] border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-2 ${
                        active
                          ? "border-ink-950 bg-ink-950 text-bg"
                          : "border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span
                          aria-hidden="true"
                          className={`grid h-9 w-9 place-items-center rounded-[10px] ${
                            active ? "bg-white/15 text-accent" : "border border-border bg-surface text-ink-950"
                          }`}
                        >
                          {iconForTab(tab)}
                        </span>
                        <ChevronRight
                          aria-hidden
                          size={15}
                          className={active ? "text-white/70" : "text-muted"}
                        />
                      </div>
                      <div className="mt-2 min-w-0">
                        <span className="block truncate text-[13.5px] font-bold">{tab}</span>
                        <span className={`block text-[11px] ${active ? "text-white/70" : "text-muted"}`}>
                          {children.length} pages
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}
    </>
  );
}
