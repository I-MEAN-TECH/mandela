# Phase 3 parallel preparation: pilot workflow verification

**State:** synthetic test development authorized on `codex/mandela-phase3-pilot-qa`. Phase 3 execution is still queued. Read `docs/AI/README.md`, `docs/PRODUCT-TARGET.md`, `docs/DELIVERY-PHASES.md`, `docs/PRODUCT-STATUS.md`, and `docs/PILOT-ACCEPTANCE-CHECKLIST.md` first.

## Assignment

Build synthetic, role-based workflow test scripts and complete this evidence-capture design. Keep changes within test-only code and this document.

## Workflow coverage

- Teacher: attendance mark, correction, offline/uncertain save, retry, wrong-class denial, and recovery.
- Bursar: record a payment, pending/confirmed state, correction, receipt/statement reconciliation, duplicate submission, uncertain response, and retry.
- Principal/admin (school lead): review a role-appropriate dashboard, exceptions, and audit history; verify access boundaries.
- Parent/guardian: only after the school chooses a consented channel and a live delivery path is verified; keep this as a gated scenario, not an assumed capability.
- Operator: backup/export and recovery only when an isolated environment and safe synthetic dataset are available.

Include attendance states and corrections, cross-class denial, duplicate/retried saves, lost-response recovery, receipt-to-ledger reconciliation, correction audit, and linked-child isolation. Use the intended setting: common Android browser, desktop browser, slow or lost connectivity, keyboard-only use, and screen-reader access. Measure completion time and help required; the gate expects users to complete agreed work without developer takeover.

For each case capture exact build/commit, environment, role and synthetic account, device/browser/network, preconditions, steps, expected and observed results, safe before/after row counts and audit references, completion time/help needed, sanitized evidence link, outcome (`pass`, `fail`, `blocked`, `not in scope`), defect owner/severity, and unresolved limitation. Do not invent pass thresholds; use explicit `school decides` fields in the blank template. Label unimplemented or unverified workflows `blocked`, never passed.

Stop the run if real learner or staff data appears, a role reads/changes unauthorized data, attendance or money cannot be reconciled, an unapproved live message/payment is triggered, or restore fails. Preserve only synthetic evidence and report the stop condition.

## Constraints

- No school contact, school provisioning, real learner/guardian/staff records, live message/payment, or production actions.
- No production app/API behavior or migration changes. Do not contact/provision a school, use real records, or run a live integration. School execution remains blocked until the prior gates pass and the school authorizes the agreed test.
- Reuse the existing pilot checklist; do not create a competing source of truth.

## Acceptance

Scripts are reproducible with synthetic data, distinguish product defects from environment/setup failures, include safe stop conditions, and map every claim to observable UI plus data/audit evidence. Clearly label any workflow that is not implemented or verified yet.

## Implemented Draft Harness (`codex/mandela-phase3-pilot-qa`)

- `backend/apps/api/src/scripts/phase3-qa-harness.ts` — synthetic-only stop-condition validator (`assertSyntheticOnly`), disposable PostgreSQL guard (`validateDisposableConfig`), and sanitized Markdown evidence formatter (`formatMarkdownReport`).
- `backend/apps/api/src/scripts/phase3-qa-harness.test.ts` — unit tests for stop conditions, disposable-cluster guards, and `blocked` vs `pass` reporting.
- `backend/apps/api/src/scripts/test-phase3-workflows.ts` — disposable-PostgreSQL synthetic workflow runner covering:
  - `P3-TCH-01`..`03`: teacher assigned-class mark/correction, wrong-class denial, offline outbox replay + duplicate idempotency + empty-marks refusal.
  - `P3-BUR-01`..`02`: bursar payment entry, receipt, audited correction, statement reconciliation, pending-to-confirmed transition, offline money refusal.
  - `P3-PRI-01`: principal `auditTrail` review and teacher fee-read boundary.
  - `P3-PAR-01`: guardian linked-child statement isolation.
  - `P3-PAR-02`, `P3-OPS-01`, `P3-UI-01`: explicitly reported as **`blocked`** until live messaging/OTP, backup/restore infrastructure, and browser/device/a11y runtime prerequisites are ready.

### Baseline Run (30 Nov 2026, base `c459216`, disposable embedded PostgreSQL 17)

- Command: `pnpm --filter @mandela/api exec tsx src/scripts/test-phase3-workflows.ts` (with `NODE_ENV=test`, `PHASE3_QA_DISPOSABLE=yes`, unique `p3qa...` slug/DB/port).
- Result: `pass=6, fail=1, blocked=3, not_in_scope=0`.
- Defect surfaced for `main` integration owner (not edited on this branch): `P3-BUR-02` failed in `backend/apps/api/src/web/queries.ts` (`confirmPayment`) with `column pa.learner_id does not exist` (should be `p.learner_id`).
