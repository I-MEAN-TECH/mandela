# Responsive app shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give Mandela a persistent desktop school-office sidebar and an app-like, touch-first phone shell without changing routes or roles.

**Architecture:** Keep the existing Next.js `AppShell` and `NavPill` for desktop. Add a small client `MobileNav` that uses existing role tabs and `NAV_CHILDREN` to provide up to four quick links plus a More disclosure. Adjust shell breakpoints and main bottom padding; use the existing token system.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind preset, `lucide-react`, `@mandela/ui`.

**Spec:** `docs/superpowers/specs/2026-11-25-responsive-app-shell.md`

## Global Constraints

- Same responsive website on phones and computers; no native-app claim.
- Preserve current role nav ordering, hrefs, children, routes, and desktop sidebar.
- All configured routes remain reachable below the `md` breakpoint.
- Touch targets are at least 48px high; safe-area and bottom-content clearance are required.
- Keep theme tokens and do not add swipe-only or hover-only behavior.

## Review Focus

- Admin with more than four sections: all remaining top-level and child routes must appear in More.
- Teacher with five or fewer tabs: quick links and More must still render correctly.
- Active child route: More should identify the current section/child.
- 320px viewport and phone safe area: nav must not overflow horizontally or cover last page actions.
- Desktop viewport: current sidebar and page width should remain unchanged.

---

### Task 1: Mobile navigation component

**Files:**
- Create: `frontend/apps/web/src/app/app/MobileNav.tsx`

- [x] Consume `tabs: string[]` and `items` derived from `tabToHref`, `iconForTab`, and `NAV_CHILDREN`.
- [x] Render up to the first four role tabs plus More in a fixed five-column bottom bar below `md` only.
- [x] Render a closable, scrollable More menu that contains every role tab and each configured child link.
- [x] Close More on route change, Escape, backdrop click, and link selection; update `aria-expanded` and expose current route.
- [x] Keep all controls at least 48px high and pad for the device safe area.

### Task 2: Adaptive shell layout

**Files:**
- Modify: `frontend/apps/web/src/app/app/AppShell.tsx`

- [x] Hide the current left rail below `md`; keep it unchanged from `md` upward.
- [x] Render `MobileNav` only below `md`.
- [x] Reserve enough bottom padding in the phone main content for the fixed nav and safe area.
- [x] Hide the low-priority density toggle below `sm`; keep page title, alerts, and account control.

### Task 3: Review and verify

**Files:**
- Review: `MobileNav.tsx`, `AppShell.tsx`, `docs/PRODUCT-TARGET.md`, `docs/DELIVERY-PHASES.md`.

- [x] Run web typecheck and theme-token check.
- [x] Review all configured role tabs/children from `navModules.tsx` for reachability.
- [ ] Inspect a 320px phone layout and a desktop layout if a running local environment is available; otherwise state that visual browser verification remains open.
- [x] Record exact results and limitations in `docs/PRODUCT-STATUS.md`.
