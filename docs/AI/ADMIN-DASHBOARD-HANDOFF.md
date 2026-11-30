# Admin dashboard parallel work handoff

**Prepared:** 30 November 2026 (Africa/Nairobi)  
**Repository:** `https://github.com/I-MEAN-TECH/mandela`  
**Integration owner:** Codex in the current thread  
**Target:** make the existing Admin dashboard clear, consistent, fast to use, and reliable on a laptop and phone. Build frontend and backend behavior together. Do not add broad ERP features or claim pilot readiness.

## Read first

1. `AGENTS.md`
2. `docs/AI/README.md`
3. This file
4. `docs/PRODUCT-TARGET.md`, `docs/DELIVERY-PHASES.md`, `docs/PRODUCT-STATUS.md`
5. `docs/SIMPLICITY.md`, `docs/FORM-NAV-STANDARDS.md`, relevant module references and installed skills for the assigned lane

Current user direction supersedes older Phase 0/1 work assignments. Phase 0/1 readiness gates remain open/unchanged unless separately verified; this Admin redesign does not pass them.

## Product/design target

The Admin dashboard is for a school owner/administrator who needs to understand the school's current state and complete common administrative work without navigating a maze. It should be calm, direct, and compact. Every number names its period/source; incomplete or unavailable data is explicit. The home screen prioritizes the few decisions/actions that need attention, not a wall of KPIs, charts, decorative cards, or duplicate shortcuts.

Use the existing Mandela brand, shared tokens, and reusable `@mandela/ui` components. Keep card, button, form, table, status, spacing, and heading patterns consistent across all assigned screens. Use shared `Button` and `buttonClassName`; web route links that look like actions should use `frontend/apps/web/src/components/ButtonLink.tsx`. Laptop is an efficient office workbench. Phone is touch-first responsive web with a clear app-like navigation pattern, safe-area clearance, no horizontal overflow, and 48px minimum controls. Avoid a separate one-off style system. Preserve keyboard use, focus visibility, contrast, loading/empty/error/success states, and accessible names.

The authenticated shell owns the page-level `h1`; screen content headings start at `h2` and follow a logical order. Avoid duplicate page-level headings.

For each assigned module, inspect the current UI, route authorization, API, query/data sources, and existing tests before redesigning. Fix the actual user task end-to-end; do not merely restyle a weak workflow. Preserve existing role limits and audit behavior. Do not silently invent policy, permissions, schema, or money semantics.

## Git collaboration

Each AI must use its own clone/checkout and its own branch. Never edit the same working directory concurrently. The handoff branch is `codex/mandela-admin-dashboard`; it contains this work order. The two implementation branches are:

- **Freebuf — People and directory:** `codex/mandela-admin-people`
- **Antigravity — Academics and school operations:** `codex/mandela-admin-academics`
- **Codex — shared shell, Admin home, shared contracts/integration:** `codex/mandela-admin-dashboard`

Clone the assigned branch (not `main` and not another lane):

```sh
git clone --branch <your-branch> https://github.com/I-MEAN-TECH/mandela.git
```

If you already have a separate clone:

```sh
git fetch origin
git switch <your-branch>
git pull --rebase origin <your-branch>
```

Commit and push each verified, scoped unit to your assigned branch. Never push or merge to `main`. The integration owner reviews all diffs, rebases in the agreed order, resolves contracts/conflicts, reruns checks, and pushes the combined accepted work to `main`.

## Lane 1 — Freebuf: People and directory

**Branch:** `codex/mandela-admin-people`  
**User problem:** Admin needs a consistent way to find and manage learner, guardian, and staff records while seeing safe, clear status and actions.

**Scope:** existing Admin-facing `/app/people/**`, `/app/directory/**`, and directly related backend records behavior/tests. Audit current routes before deciding exact screens. Deliver a compact, consistent list/detail/form experience with useful search/filter/empty/error states, correct role-specific actions, and auditable writes where the current behavior requires them.

**Boundaries:** do not edit `/app` home, global app shell, shared UI package, `backend/apps/api/src/web/web.controller.ts`, `backend/apps/api/src/web/queries.ts`, `frontend/apps/web/src/lib/api.ts`, migrations, queue/status/AI docs, money routes, or academic/operations routes. If endpoint/client wiring or shared API contract changes are needed, document the proposed endpoint, request/response, authorization, query, and tests in your handoff; leave those shared files for Codex integration. Do not introduce schema changes without a concrete proposal and approval from the integration owner.

## Lane 2 — Antigravity: Academics and school operations

**Branch:** `codex/mandela-admin-academics`  
**User problem:** Admin needs a legible view of academic coverage and core school operations with safe, understandable next actions.

**Scope:** existing Admin-facing `/app/academics/**`, `/app/operations/**`, and directly related backend service/helper tests. Audit actual routes first. Focus on clear hierarchy, consistent controls/status/data tables, responsive behavior, truthful data periods, role authorization, and safe audited operations. Keep each screen focused on its actual job rather than copying the Admin home.

**Boundaries:** do not edit `/app` home, global app shell, shared UI package, `backend/apps/api/src/web/web.controller.ts`, `backend/apps/api/src/web/queries.ts`, `frontend/apps/web/src/lib/api.ts`, migrations, queue/status/AI docs, money routes, or people/directory routes. If endpoint/client wiring or shared API contract changes are needed, document the proposal and tests in your handoff; leave shared files for Codex integration. Do not add routes/features just to fill the screen.

## Lane 3 — Codex: Home, shared shell, and integration

**Branch:** `codex/mandela-admin-dashboard`  
**Scope:** `/app` Admin home and pulse data, global authenticated shell/navigation where needed for Admin consistency, reusable UI contracts/primitives, `/app/inbox` approval/task visibility and controls, and integration of the two lanes after review. Codex owns shared controller/query/API typing files and migrations. Finance routes are a separate follow-on after the first three lanes establish a stable foundation; do not let that silently expand another lane.

## Acceptance for every lane

- Frontend and backend behavior are both reviewed; any backend omission is stated explicitly, not presented as finished.
- Existing tenant scoping, authorization, RLS, audit, validation, idempotency, and money rules remain correct.
- Use synthetic test data only. No live providers, school data, deployment, or production actions.
- Run the focused unit/API tests, relevant typecheck/build, design/theme checks, and browser checks appropriate to the change. Record command, base and head commit, and result.
- Inspect at minimum 320px, 390px, tablet, and 1440px desktop where a browser UI changes; verify no horizontal overflow, keyboard operation, focus, loading/empty/error states, and tap-target size.
- Add regression coverage for every fixed defect. For access/data changes include allowed and denied roles and tenant boundaries.
- Do not update `PRODUCT-STATUS.md` to claim a capability or gate passed unless independently verified on the resulting commit.

## Required initial response from each AI

Before edits, report: assigned branch and base commit; queue item; allowed files; relevant skills; backend/frontend plan; dependencies; and exact acceptance evidence. Stop and tell Codex if a requirement crosses lane boundaries.

## Required final handoff

1. Branch and base/head commit; commit IDs pushed.
2. Queue line covered and files changed.
3. Frontend and backend behavior delivered, with API/migration impact.
4. Exact commands, environment, viewport/role, and pass/fail results.
5. Known gaps, conflicts/dependencies, and confirmation that no real data/provider was touched.

## Integration sequence

1. Codex lands the shared design/API contract and Admin home foundation on this branch.
2. People and Academics/Operations lanes work in separate clones from the handoff checkpoint and push small verified commits.
3. Codex reviews each branch's diff against this contract, tests, and route roles; requests fixes where needed.
4. Codex integrates accepted branches in order, resolves shared wiring, runs the combined test/build/browser checks, then pushes the verified combined result to `main`.
5. Only then report what is complete and list any remaining Admin modules/gates honestly.

## Copyable note for other AIs

> We are redesigning Mandela's Admin dashboard, backend and frontend together. Use your assigned isolated GitHub branch and your own clone. Read `AGENTS.md`, `docs/AI/README.md`, and `docs/AI/ADMIN-DASHBOARD-HANDOFF.md` first. Freebuf owns People/Directory on `codex/mandela-admin-people`; Antigravity owns Academics/Operations on `codex/mandela-admin-academics`. Do not edit shared shell, shared UI package, central API controller/query/client, migrations, other lanes, or `main`. Preserve tenant/security/audit rules, use existing UI tokens, test synthetic data at phone and desktop sizes, commit and push verified small units to your branch, and return the required handoff evidence. Codex owns shared foundation, reviews/compiles your work, and pushes the combined verified result to `main`.
