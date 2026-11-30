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

For a fresh checkout, clone the assigned branch directly:

```sh
git clone --branch codex/mandela-phase2-import https://github.com/I-MEAN-TECH/mandela.git
# or
git clone --branch codex/mandela-phase3-pilot-qa https://github.com/I-MEAN-TECH/mandela.git
```

For an existing clone, sync only the assigned branch before continuing:

```sh
git fetch origin
git switch codex/mandela-phase2-import # use the assigned branch
git pull --rebase origin codex/mandela-phase2-import
```

After each verified unit, commit and push to that branch. Fetch other branches to review their work; do not merge another branch or push directly to `main`. The integration owner reviews and integrates work when the phase gate permits it. Do not run two agents in the same checkout. Remove a local checkout only after confirming its commits exist on GitHub.

### Scope and merge rules

- Every code change needs an exact item in `docs/DELIVERY-PHASES.md` before implementation. An agent may not choose a later phase because the task looks independent.
- The owner has authorized two non-integrating draft branches while Phase 0/1 gates remain open: Phase 2 staged-import code/tests on `codex/mandela-phase2-import`, and Phase 3 synthetic workflow tests on `codex/mandela-phase3-pilot-qa`. They are proposals only. No schema migration, learner data, live school setup, live message/payment, production rollout, or merge is authorized before Phase 0/1 passes and the relevant phase is activated.
- Phase 2 owns only the staged-import UI/API/query surface and its tests, plus `docs/AI/phase-2-import-preparation.md`. Phase 3 owns only synthetic workflow test scripts and `docs/AI/phase-3-workflow-preparation.md`. Neither edits migration files, shared queue/status/authority docs, common UI, or unrelated routes.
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

- Phase 2 branch: `codex/mandela-phase2-import` — staged import draft implementation plus synthetic tests.
- Phase 3 branch: `codex/mandela-phase3-pilot-qa` — synthetic workflow verification scripts.
- Primary integration owner: continue Phase 0/1 only, keep the formal gates open until evidence passes, and own migration numbering/integration.

### Current GitHub branches (30 Nov 2026)

- Repository: `https://github.com/I-MEAN-TECH/mandela` (`origin`).
- `main` is pushed at `3808f5c`. It includes production DB configuration checks, the pending-payment confirmation query/RLS fix, and the accepted synthetic Phase 3 test harness; Phase 0/1 gates remain open.
- `codex/mandela-phase2-import` is pushed at `a8e3e8a`, based on `c459216`, so it is behind current `main`. It contains pure staged-import mapping/commit planning and synthetic tests: 62 mapping assertions and 43 commit-plan assertions passed with a focused strict TypeScript check on 30 Nov. It has no database, API, or UI wiring and is not approved for real records. Rebase only when Phase 2 is activated and integration is authorized.
- `codex/mandela-phase3-pilot-qa` is pushed at `c9bca75`, based on `c459216`. Its test-only harness is integrated on current `main`; current-main verification on 30 Nov passed 7 executable synthetic PostgreSQL cases and explicitly blocked 3 provider/operations/browser cases. The feature branch itself is not yet rebased on current `main`.
- Phase 2 remains unmerged while its queue gate is closed. No real data, production, school setup, or live provider activity is authorized while Phase 0/1 gates remain open.

The exact active queue remains authoritative if these assignments are changed.

## Shareable branch assignments

Use [BRANCH-HANDOFF.md](./BRANCH-HANDOFF.md) for current GitHub branch names, Freebuf/Antigravity assignments, push cadence, constraints, and handoff evidence requirements.
