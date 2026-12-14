# Operations Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Restore Operations subnavigation and rebuild its landing route as a role-aware school-operations workbench.

**Architecture:** Keep the shared navigation registry as the source of truth. Register `/app/operations` as the Operations overview child, then derive landing desk links from the same visible child list so navigation and page content cannot drift. Preserve existing pulse/API behavior and role gates.

**Tech Stack:** Next.js App Router, TypeScript, React, Tailwind utilities, `@mandela/ui`, existing navigation contract tests.

**Spec:** `docs/superpowers/specs/2026-12-14-operations-module-design.md`

## Global Constraints

- Use existing `@mandela/ui` tokens and the ink-and-paper theme.
- No migrations, API/RLS changes, live providers, or real learner data.
- Keep work serially on `main`; preserve unrelated untracked files.
- Phone layouts must retain navigation and use touch targets of at least 48px.
- Mark authenticated browser scenarios blocked when no synthetic session exists.

## Review Focus

- Landing route matching: `/app/operations` must produce the Operations child bar.
- Registry/page drift: every Operations child shown by navigation must have a usable landing link and icon.
- Role visibility: restricted cards must not be shown to unauthorized staff.
- Pulse failure: unavailable pulse data must not render fabricated counts.
- Narrow layout: landing cards and controls must not overflow at 320px/390px.

---

### Task 1: Operations navigation contract

**Files:**
- Modify: `frontend/apps/web/src/app/app/navModules.tsx`
- Test: existing web navigation contract test discovered under `frontend/apps/web`

- [ ] Write a focused assertion that `NAV_CHILDREN.Operations` contains an overview child at `/app/operations` and that all child labels resolve through `iconForChild`.
- [ ] Run the focused navigation test and record the RED failure for the missing overview child.
- [ ] Add the `Operations overview` child and matching icon to the registry.
- [ ] Run the focused navigation test again and confirm the Operations assertions pass. Existing unrelated Alumni collision remains out of scope.

### Task 2: Operations landing workbench

**Files:**
- Modify: `frontend/apps/web/src/app/app/operations/page.tsx`
- Test: existing Operations/web typecheck and navigation checks

- [ ] Replace the three-card legacy tool list with a task-focused landing desk that includes Today metrics when available, an attention-safe fallback when pulse is unavailable, and all role-visible Operations child links except the overview itself.
- [ ] Use current `@mandela/ui` components/tokens, concise school-office copy, visible focus, and responsive one-column behavior on phone widths.
- [ ] Keep `requireSession`, `requireBootstrap`, staff-only redirect, role gating, and `getAdminPulse` behavior unchanged.
- [ ] Run web typecheck, focused navigation checks, theme check, and a clean production build with the dev server stopped.

### Task 3: Operations picker pass

**Files:**
- Modify: only Operations forms found to use raw learner/staff selects after inventory, expected candidates include Library, Hostel, and Duty Rosters.
- Test: existing filtered picker regression checks plus focused component checks for changed forms.

- [ ] Inventory exact learner/staff selection forms in Operations and identify whether an existing shared filtered picker can be passed the required fields without API changes.
- [ ] Add class/stream learner filters and role/department staff filters only to the identified forms, preserving selected IDs when filters change where the component contract supports it.
- [ ] Run picker regressions, web typecheck, theme check, and changed-route checks. Leave forms that require new server search or schema work queued rather than broadening this slice.

### Task 4: Verification and evidence

- [ ] Run `git diff --check`.
- [ ] Run authenticated synthetic browser checks at 320px, 390px, tablet, and 1440px if a session is available; otherwise record the scenario as blocked.
- [ ] Update `docs/PRODUCT-STATUS.md` only with fresh scoped evidence and limitations.
- [ ] Commit the verified slice on `main` and push to `origin/main` only after checks pass; do not stage `.planning/2026-12-14-care-crash/`.
