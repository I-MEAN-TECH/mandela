# Mandela AI contributor entrypoint

This page describes the repository's AI work process. It is not a product roadmap. Read it after the repository-root `AGENTS.md`.

## Read before work

1. `AGENTS.md` — repository rules, active model and branch policy, skill selection, and work boundaries.
2. `docs/PRODUCT-TARGET.md` — user, problem, promise, pilot model, and explicit deferrals.
3. `docs/DELIVERY-PHASES.md` — the only active delivery queue. Find or add the exact task before editing.
4. `docs/PRODUCT-STATUS.md` — verified behavior, evidence, and gaps.
5. Only the relevant technical/design references linked there or in `AGENTS.md`.

If documents disagree, follow the authority order in `AGENTS.md`. Older roadmaps, preparation notes, screenshots, and completion marks are historical until current code and fresh evidence confirm them.

## Work model

- Use one AI model for the whole repository task. Work serially; do not dispatch work to other models or agents.
- `main` is the only active working and integration branch. Use one checkout at a time; do not create task/provider branches or parallel worktrees.
- Follow repository branch protections. Push validated work to `main` only when permitted; do not bypass protections. If direct updates are blocked, stop and get the repository owner to resolve the workflow rather than creating a task branch.
- Existing branch refs may contain unique work. Keep them inactive until reviewed and safely reconciled; do not delete, merge, or overwrite them as part of routine cleanup.
- Before implementation, confirm the exact delivery-queue item, allowed files, dependencies, relevant skills, and acceptance evidence. Update the queue first if the work is not listed.
- Follow the active Admin/Finance queue items in `docs/DELIVERY-PHASES.md` serially. Phase 0/1 pilot-readiness gates remain separate and open unless independently verified; Admin or Finance work does not pass them.
- Do not use real learner data or live providers unless the current queue and required gates explicitly authorize them.
- Record only fresh, scoped verification in `docs/PRODUCT-STATUS.md`. Code existence and local mocks are not production evidence.

## System invariants

- **Tenant boundary at every layer.** Resolve the school through trusted host/session context; enforce authorization in the API and PostgreSQL RLS. UI hiding and API checks alone are insufficient.
- **Current, tenant-bound identity.** Preserve existing principal resolution and role checks. A stale token, user-supplied tenant header, or cached role is not authority.
- **Learner information is sensitive.** Use synthetic records only in development, regression tests, plans, screenshots, and logs. Do not add identifying child data to fixtures, telemetry, commits, or support examples.
- **Money is exact and explainable.** Persist money as integer cents using existing schema conventions. Preserve allocation/reconciliation behavior, confirmation states, idempotency, and audit history.
- **Important writes are attributable.** Follow existing transaction and audit patterns for learners, guardians, staff, permissions, attendance, payments, consent, and messages.
- **Migrations are shared state.** School migrations live in `backend/db/school/` and use ordered numeric filenames. Inspect the migration list and migrator first; make forward-only changes with disposable PostgreSQL evidence when the active queue requires them.
- **Keep boundaries clear.** The web server-side API client calls the NestJS API; business rules and authorization belong in the API/database. Reuse existing packages and avoid introducing a second state, validation, or database layer without a queued reason.
- **The web app is responsive web.** Use existing `@mandela/ui` tokens/components. Preserve the desktop workbench, touch-first phone layout, safe-area clearance, and 48px controls. Do not claim native-app behavior.

## Handoff evidence

At completion, report the queue item, branch and base commit, files changed, commands or user flows with environment and results, API/migration impact, known gaps, and whether real data or a live provider was used. Report blockers plainly. A documentation or preparation change does not pass a product gate.

`BRANCH-HANDOFF.md` and the phase-specific preparation notes are retained as historical records only. They do not assign current work or authorize a branch, model, phase, migration, or provider action.
