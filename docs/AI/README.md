# Mandela AI contributor entrypoint

This is the required starting point for Codex, Freebuf, Antigravity, and any other AI coding agent. Read it after the repository-root `AGENTS.md`; it points to the current product authority and describes safe collaboration. Do not treat this page as a second product roadmap.

## Read in this order

1. `AGENTS.md` — repository rules, skill selection, work boundaries.
2. `docs/PRODUCT-TARGET.md` — user, problem, promise, pilot model, deferrals.
3. `docs/DELIVERY-PHASES.md` — the only active queue. Find an exact task before editing.
4. `docs/PRODUCT-STATUS.md` — verified behavior, evidence, and gaps.
5. Only the relevant technical/design references linked there or in `AGENTS.md`.
6. The assigned task file in this folder, if one is named in the handoff.

If two documents disagree, follow the authority order in `AGENTS.md`. Treat older module inventories, roadmaps, screenshots, prompts, and completion marks as historical until current code and fresh evidence confirm them.

## Mandela system invariants

- **One tenant boundary at every layer.** Resolve the school from a trusted host/session path; enforce authorization in the API and PostgreSQL RLS. Never rely on UI hiding or API checks alone. Production proxy trust and cross-school HTTP behavior still require verification; do not describe them as proven.
- **Identity is current and tenant-bound.** Use existing session/principal resolution and role checks. A stale token, user-supplied tenant header, or cached role is not authority. Preserve fail-closed production tenant resolution.
- **Learner information is sensitive.** Use synthetic records only in development, regression tests, plans, screenshots, and logs. Never add identifying child data to fixtures, telemetry, commits, or support examples.
- **Money is exact and explainable.** Persist money as integer cents using existing schema conventions. Preserve allocation/reconciliation behavior, confirmation states, idempotency, and audit history. Never silently overwrite, net, or round a school balance.
- **Important writes are attributable.** Follow existing transaction and audit patterns for changes to learners, guardians, staff, permissions, attendance, payments, consent, and messages. Define who may correct a record and how the correction is visible before changing its write path.
- **Migrations are shared state.** School migrations live in `backend/db/school/` and use ordered numeric filenames. Inspect the current migration list and migrator before proposing one. Only one integration owner assigns the next migration number; parallel agents must not independently add migrations or edit an existing migration. Add a forward-only migration and disposable PostgreSQL evidence when the active queue requires it.
- **The web app is responsive web.** `frontend/apps/web` is the authenticated Next.js app; `frontend/apps/site` is public web; `frontend/packages/ui` owns shared `@mandela/ui` components. Use existing tokens/components. Desktop is a school-office workbench; phone is touch-first responsive web with all destinations available, safe-area/fixed-bar clearance, and controls at least 48px. Do not claim native-app behavior.
- **Keep boundaries clear.** The web server-side API client calls the NestJS API; business rules and authorization belong in the API/database, not duplicated in React screens. Shared UI belongs in `@mandela/ui` only when truly reusable. Follow existing package conventions and avoid introducing a second state, validation, or database layer without a queued reason.

These are guardrails, not proof that every current code path already satisfies them. Verify the assigned path and report any violation rather than broadening the task silently.

## Parallel work model

### Isolation

- One agent, one GitHub branch, one named task. Never have two tools edit the same checkout or branch concurrently.
- The integration owner maintains the base branch, queue, migration numbering, shared schemas/contracts, and final merge order.
- Agents must push each small, verified commit to their assigned GitHub branch. A commit on a local disk is not a backup.
- A working copy still uses disk on whichever machine or cloud workspace runs the coding tool. GitHub branches store the shared history remotely; they do not remove the need for a checkout while editing.

For a fresh checkout, clone the assigned Phase 0/1 branch from [BRANCH-HANDOFF.md](./BRANCH-HANDOFF.md):

```sh
git clone --branch codex/mandela-phase0-ui-acceptance https://github.com/I-MEAN-TECH/mandela.git
# or
git clone --branch codex/mandela-phase1-tenant-security https://github.com/I-MEAN-TECH/mandela.git
```

For an existing clone, sync only the assigned branch before continuing:

```sh
git fetch origin
git switch <your-assigned-branch>
git pull --rebase origin <your-assigned-branch>
```

After each verified unit, commit and push to that branch. Fetch other branches to review their work; do not merge another branch or push directly to `main`. The integration owner reviews and integrates work when the phase gate permits it. Do not run two agents in the same checkout. Remove a local checkout only after confirming its commits exist on GitHub.

### Scope and merge rules

- Every code change needs an exact item in `docs/DELIVERY-PHASES.md` before implementation. An agent may not choose a later phase because the task looks independent.
- **Current owner direction:** all contributors focus on Phase 0/1. Phase 2 and Phase 3 branches are parked; do not continue implementation there or merge their proposals until both Phase 0 and Phase 1 gates pass and the owner activates the next work.
- Current lanes: Phase 0 teacher/bursar browser acceptance on `codex/mandela-phase0-ui-acceptance`; Phase 1 tenant-boundary API/RLS regression work on `codex/mandela-phase1-tenant-security`; integration owner handles queue/status, shared docs, migration numbering, and gate evidence on `main`.
- Keep lane boundaries: browser lane owns existing teacher/bursar web routes and synthetic browser evidence; tenant lane owns API/RLS tests and non-migration API fixes. Neither changes migrations, shared UI/theme tokens, or the other lane's assigned paths. If a migration or shared contract is needed, stop that change and report it to the integration owner.
- A branch is a proposal, not an approved product change. The integration owner reviews its diff, validates references and acceptance cases, and merges only after the phase gate and queue allow the work. Rebase/retest each accepted branch on the current integration baseline; discard stale assumptions.
- If tasks share a schema/API/interface, sequence them: one owner writes the contract and migration; other contributors wait for that interface or work on isolated tests/docs. Never let parallel agents choose the same migration number.

### Handoff required from every agent

Before coding, report: assigned queue line, files allowed, relevant skills used, dependencies, and exact acceptance evidence. At handoff, report:

1. branch name and base commit;
2. files changed and queue line covered;
3. commands/flows run with environment and results;
4. migration/API contract impact (or `none`);
5. known gaps, risks, and whether any real data/provider was touched (`no` for prep tasks).

Do not say “done” from code presence alone. Record fresh evidence in `docs/PRODUCT-STATUS.md` only for behavior that was actually verified; preparation documents do not make product capability claims.

## Current safe parallel assignments

- Phase 0 browser lane: `codex/mandela-phase0-ui-acceptance` — existing teacher/bursar flows and synthetic browser acceptance only.
- Phase 1 tenant-security lane: `codex/mandela-phase1-tenant-security` — API/RLS role and cross-school regression coverage; no migrations.
- Integration owner: `main` — shared queue/status/authority docs, migration numbering, review, gate evidence, and Phase 0/1 integration.
- Phase 2 `codex/mandela-phase2-import` and Phase 3 `codex/mandela-phase3-pilot-qa` are parked until both earlier gates pass and the owner activates new work. Existing remote history is preserved.

### Current GitHub checkpoint (30 Nov 2026)

- Repository: `https://github.com/I-MEAN-TECH/mandela` (`origin`).
- `main` is pushed at `06638f5`; Phase 0/1 gates remain open. It includes the verified synthetic Phase 3 harness and payment/RLS correction from prior authorized work.
- `codex/mandela-phase0-ui-acceptance` and `codex/mandela-phase1-tenant-security` are the new active Phase 0/1 work branches. See `BRANCH-HANDOFF.md` for exact scope and checkout steps.
- `codex/mandela-phase2-import` (`a8e3e8a`) and `codex/mandela-phase3-pilot-qa` (`c9bca75`) remain preserved but inactive. No agent should add commits there under the current direction.

The delivery queue and current owner direction control if an older assignment or branch document differs.

## Shareable branch assignments

Use [BRANCH-HANDOFF.md](./BRANCH-HANDOFF.md) for current GitHub branch names, Freebuf/Antigravity assignments, push cadence, constraints, and handoff evidence requirements.
