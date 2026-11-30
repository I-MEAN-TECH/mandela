# Teacher attendance redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the teacher attendance route explicit, class-selectable, phone-friendly, and truthful about save outcomes.

**Architecture:** Keep the existing server-rendered Next.js page, `getClasses`, `getRoster`, `markAttendanceAction`, and offline outbox. Add a GET-selected class and make the client component model missing marks distinctly; use existing `@mandela/ui` components/tokens without changing the theme or backend.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind preset, `@mandela/ui`.

**Spec:** `docs/superpowers/specs/2026-11-25-teacher-attendance-redesign.md`

## Global Constraints

- Keep the existing ink-and-paper theme and `@mandela/ui` contract.
- Do not change the attendance API or database schema.
- Never turn a null mark into present.
- Show saved only after a successful API response; offline queue feedback must remain distinct.
- Use status text and accessible control names; color alone cannot carry state.
- No unrelated module changes.

## Review Focus

- Null and unknown attendance values: unknown/null must not silently become present.
- Invalid class query: must not fetch a roster for an unlisted class id.
- Failed save: must display an error and must not claim saved.
- Offline save: must be clearly queued, not represented as a server-confirmed save.
- Empty roster/classes and narrow viewport: each needs useful content and operable controls.

---

### Task 1: Server-rendered class selection

**Files:**
- Modify: `frontend/apps/web/src/app/app/mark/page.tsx`

**Interfaces:**
- Consume `ClassRow[]` from `getClasses()` and existing `getRoster(classId: number)`.
- Render a GET form targeting `/app/mark` with a `classId` select only when classes exist.

- [ ] Accept `searchParams` as promised Next.js params and select the requested class only when its id is present in `getClasses()`; otherwise use the existing safe first-class fallback.
- [ ] Fetch roster only for the selected listed class.
- [ ] Render selected class name, learner count, and useful separate no-class/empty-roster guidance.
- [ ] Keep page title and subtext focused on marking today's roll.

### Task 2: Explicit learner states and truthful save feedback

**Files:**
- Modify: `frontend/apps/web/src/app/app/mark/MarkButtons.tsx`

**Interfaces:**
- Preserve `MarkButtons({ roster, action })` and action payload `{ learnerId: string; mark: string }[]`.
- Preserve `queueOfflineOp("attendance.mark", { marks })`.

- [ ] Initialize each mark from the server value or `""`; count null/empty/unsupported states as not marked and never as present.
- [ ] Show recorded status counts and not-marked count with labels and readable text.
- [ ] Provide each learner a named, keyboard-operable group of four `aria-pressed` choices; expose a visible Not marked state before selection.
- [ ] Disable save until all roster learners have supported explicit marks; explain how many remain.
- [ ] Check action result: only `ok` shows Saved; failed result shows its error and allows retry; offline enqueue shows Queued.
- [ ] Keep pending state announced and prevent repeat submission while pending.
- [ ] Ensure focus indicators and narrow-phone layout work using current tokens/classes.

### Task 3: Review the slice

**Files:**
- Review: files listed above and `docs/DELIVERY-PHASES.md`.

- [x] Run the web TypeScript check and fix errors introduced by this slice.
- [x] Review route behavior for valid/invalid class ids, null marks, empty rosters, save failure, and offline queue states from code paths.
- [x] Review the diff for unrelated files and any non-token colors.
- [x] Record the exact verification result and limitations in `docs/PRODUCT-STATUS.md`.

## Handoff

After this slice, review the teacher attendance workflow before designing the next module. Do not apply the cards/KPI/chart redesign across all dashboards until the pilot school and users validate which information and actions they need.
