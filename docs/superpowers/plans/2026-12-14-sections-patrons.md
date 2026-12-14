# Sections & Patrons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Modernize Sections & Patrons and replace raw learner/staff selection with advanced filtered controls.

**Architecture:** Keep the existing server page and section APIs. Load the existing 5,000-row learner read alongside staff and pass minimal picker data into the client. Add local section filtering and a focused detail workbench without changing persistence contracts.

**Tech Stack:** Next.js App Router, TypeScript, React, `@mandela/ui`, existing filtered picker components.

**Spec:** `docs/superpowers/specs/2026-12-14-sections-patrons-design.md`

## Global Constraints

- Use current `@mandela/ui` tokens and the ink-and-paper theme.
- No migrations, API/RLS changes, or live providers.
- Synthetic data only; preserve existing role and tenant checks.
- Touch controls are at least 48px where the form requires interaction.
- Do not broaden into the global picker migration or Store/Events redesign.

## Review Focus

- Learner member add must never ask for a UUID.
- Staff patron assignment must compose search, role, and department filters.
- Section filters must preserve meaningful counts and empty states.
- Detail loading and action errors must be visible and retryable.
- Narrow layouts must retain all actions without horizontal overflow.

---

### Task 1: Data and picker wiring

**Files:**
- Modify: `frontend/apps/web/src/app/app/operations/sections/page.tsx`
- Modify: `frontend/apps/web/src/app/app/operations/sections/SectionsClient.tsx`

- [ ] Load active learners with `getLearners(5000)` and pass name, class, and stream fields.
- [ ] Pass staff role, department, and classes through to the client.
- [ ] Replace the section patron select with `FilteredStaffSelect` in touch mode.
- [ ] Replace the section member UUID input with `FilteredLearnerSelect` in touch mode.
- [ ] Preserve existing action payloads and refresh behavior.

### Task 2: Register workbench UI

**Files:**
- Modify: `frontend/apps/web/src/app/app/operations/sections/SectionsClient.tsx`
- Test: focused picker regression and web typecheck

- [ ] Add search, kind, status, and attention filters for section rows.
- [ ] Show filtered counts and explicit no-match/empty states.
- [ ] Modernize section rows with current tokens, clear patron/member/kit status, and 48px action targets.
- [ ] Keep admin/principal management actions role-gated.

### Task 3: Detail states and responsive polish

**Files:**
- Modify: `frontend/apps/web/src/app/app/operations/sections/SectionsClient.tsx`

- [ ] Add explicit detail loading failure state with retry.
- [ ] Make member/session/kit panels readable on desktop and one-column on phone.
- [ ] Surface pending and error messages for add/remove/session actions.
- [ ] Ensure keyboard focus and no hover-only actions.

### Task 4: Verification and evidence

- [ ] Run filtered learner picker regression.
- [ ] Run web typecheck and theme check.
- [ ] Run navigation contract and record unrelated baseline failures separately.
- [ ] Stop dev server and run production build.
- [ ] Run `git diff --check`.
- [ ] Run authenticated synthetic browser checks if a session exists; otherwise mark blocked.
- [ ] Update product status, commit, and push verified changes without staging the pre-existing Care planning directory.
