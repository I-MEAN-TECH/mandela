# Dashboard Module Delivery Plan

**Prepared:** 17 December 2026  
**Authority:** Owner direction recorded in `docs/DELIVERY-PHASES.md`; product scope and priorities remain governed by `docs/PRODUCT-TARGET.md`; module requirements are in [`MODULE-BY-MODULE-AUDIT-2026-12-17.md`](MODULE-BY-MODULE-AUDIT-2026-12-17.md).  
**Purpose:** coordinate the full dashboard across two developers without splitting a workflow between frontend and backend or weakening the existing product and data boundaries.

## Product target and honest scope

Work across all 11 areas the owner listed: Overview, Finances, People, Academics, Operations, Care, Inbox, Insights, Homework, Class, and Settings. “Work across all 11” means each gets a named owner, a prioritized core workflow, and a tracked status. It does not mean every specialist feature is ready or that all 11 can honestly be called complete in one week.

The canonical shared navigation in `PRODUCT-TARGET.md` remains Overview, Finances, People, Academics, Operations, Care, Inbox, Insights, and Settings. Class and Homework are included as role-specific work areas and routes; do not add new top-level module families or duplicate navigation without a separate product decision. Settings stays last in navigation, but access control, recovery, and privacy settings remain high-priority release gates.

The first market hypothesis is owner-led Kenyan private primary and junior schools. Prioritize reliable setup/import, teacher attendance and classroom work, fee collection/correction/reconciliation, safe parent information, and export/restore. Do not spend the first delivery window on broad feature count, unverified live integrations, or comprehensive curriculum claims.

## Ownership

| Owner | Areas | End-to-end responsibility |
|---|---|---|
| **Lewis — `lewis` branch** | Overview, People, Academics, Class, Homework | UI, API behavior, data contracts, authorization checks, empty/error/success states, and module evidence for these areas. |
| **Alex — `alex` branch** | Finances, Operations, Care, Inbox, Insights, Settings | UI, API behavior, data contracts, authorization checks, empty/error/success states, and module evidence for these areas. Alex creates/pushes the branch per `docs/DEVELOPMENT.md`. |
| **Lewis as integration lead on `prod`** | Shared shell and cross-module contracts | Review Alex’s handoff, reconcile overlap, integrate both branches, coordinate the combined checks, record status, then promote only reviewed work to `main`. |

Do not divide by frontend versus backend. A module owner owns its user workflow from screen action through API and persisted result. A route returning 200, a page rendering, or a source-level button is not proof that the workflow is complete.

## Module outcomes and order

Priority describes delivery order, not the menu order. P0 is a safety/integrity gate; P1 is central to daily school use; P2 is pilot-scoped breadth. Each row must use the specific forms, actions, and risks in the corresponding audit section.

| Area / owner | Priority | Core outcome before calling the slice done |
|---|---:|---|
| **Settings — Alex** | P0 | School staff invitations bind an approved role; role changes and recovery are attributable and do not allow self-elevation or lockout. Provisioning, tenant and role checks, and backup/restore controls show truthful state. Keep Settings last in navigation. |
| **People — Lewis** | P0 | Staff can add or stage-import learners, guardians, and staff; preview and reconcile every row; resolve duplicates deliberately; link families/classes safely; retry/correct without silent writes. Fix known dead Admissions “Log another” action. Do not load real learner records before the gates pass. |
| **Finances — Alex** | P0/P1 | A bursar can configure class/stream charges, issue and review bills, record/confirm a payment, correct it with an audited reversal, and reconcile learner statement to class/school totals. Preserve integer cents, confirmation, allocations, idempotency, and audit history. |
| **Class — Lewis** | P1 | A teacher sees only assigned classes and the right roster; can open the correct class, see term/stream context, and reach attendance/work actions without cross-class data exposure. |
| **Academics — Lewis** | P1 | Complete one selected CBE/CBC pilot path from learning area/task and rubric through learner evidence, correction/moderation, approval, and a readable report. Other curriculum support remains unclaimed until separately proved. |
| **Homework — Lewis** | P1 | Teacher can draft, publish, find, and close class work; guardian/learner views are scoped to linked children; submission/feedback states are explicit where the current product supports them. No dead create, publish, or success actions. |
| **Overview — Lewis** | P1 | Shared staff structure presents role-authorized, source-backed summaries and useful next actions; KPI definitions and date scope are clear; links resolve; no invented or cross-role totals. Parent Home remains separate. |
| **Inbox — Alex** | P1 | Tasks/approvals show requester, owner, source, status and decision history; prevent unauthorized/self-approval where policy requires it. Communication previews audience and reports actual queued/sent/failed provider evidence. No unverified live send. |
| **Insights — Alex** | P1 | Reports reconcile to source workflows and state their scope/formula; authorized users can export the permitted data; audit/export evidence and backup/restore workflow are clear. Do not label a checkbox as legal compliance. |
| **Care — Alex** | P0 security / P2 workflow | Separate conduct, counselling, consent, and health scopes; API/RLS and UI enforce least privilege; corrections retain history. Care records stay synthetic until role/access/retention safeguards are verified. |
| **Operations — Alex** | P2, except pilot blockers | Complete only the operational desk workflows needed for the pilot; repair actions that fail, clarify ownership/status/history, and preserve safety/privacy. Do not claim every transport, hostel, store, library, or facilities workflow is ready by route presence alone. |

## Delivery waves

1. **Coordinate and lock contracts:** both developers sync from the current `main` before work; keep separate working branches; agree API request/response shapes and any shared-file or schema edits before implementing them.
2. **Close cross-cutting P0 risks:** secure role-bound staff access (Settings/People), safe learner import (People), finance correction/reconciliation (Finances), and sensitive Care access. These are release gates even if their menu areas are not the first visual redesign.
3. **Finish the daily-use chain:** school/class setup → assigned class → attendance and classroom evidence/homework → accurate fee/payment/statement → safe parent view or verified communication. Keep Overview summaries consistent with the underlying records.
4. **Bound supporting modules to pilot needs:** Inbox, Insights, and Operations complete the actions needed by the core chain, including audit, export and restore. Defer specialist breadth that does not unblock it.
5. **Integrate and record evidence:** merge both branches into `prod`, resolve shared-file/migration conflicts there, run relevant typechecks/theme/security/RLS/build and synthetic workflow checks, then update `PRODUCT-STATUS.md`. Promote to `main` only after review and successful integration. Do not claim pilot readiness from module completion alone; Phase 0/1 gates remain separate.

## Parallel-work coordination rules

- Each owner changes their own module files and module-specific UI/API logic. Do not make broad formatting or unrelated refactors in shared files.
- `web.controller.ts`, `queries.ts`, `api.ts`, `navModules.tsx`, shared role/access helpers, and shared UI components can create cross-branch conflicts. Before changing one, tell the other owner the exact area and proposed API/schema contract. Integrate those edits serially on `prod` if both lanes need the same file.
- Database migrations are shared ordered state. Reserve the next migration number before authoring; never edit an applied migration. Resolve numbering and review RLS on `prod` before migration execution.
- Do not change role grants, shared navigation layout, the theme, or generic design tokens inside a module slice unless a separate queue item explicitly authorizes it. Existing `@mandela/ui` components and tokens are the visual contract.
- Use synthetic records and avoid real providers. Keep raw learner, health, secret, and payment credentials out of logs.
- Push small, explainable commits to the owner branch. `prod` is the integration/testing point; `main` stays stable.

## Completion record per module

For each area, record in `docs/PRODUCT-STATUS.md`: (1) exact commit/branch; (2) user workflow completed; (3) role and tenant boundary checked; (4) forms, tables, buttons, correction/retry and loading/empty/error/success behavior covered; (5) exact command or recorded user walkthrough and result; (6) device/role/browser/provider limitations. Use “implemented, not verified” where evidence is incomplete. Do not mark the module done because only its UI was changed.

## Schedule reality

The 11-area ownership map is ready for parallel implementation, but the audit and current status say several workflows and release gates remain open. A calendar target of “this week” is not evidence that the work can be completed safely. At the end of the week, report completed slices and remaining gates; reduce scope or move the date rather than treating unverified modules as finished.
