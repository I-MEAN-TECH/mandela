# Phase 3 preparation notes: pilot workflow verification

**State:** historical reference only. The test-only harness is integrated on `main`; Phase 3 execution is still queued. This document assigns no work and authorizes no branch. Read `docs/AI/README.md`, `docs/PRODUCT-TARGET.md`, `docs/DELIVERY-PHASES.md`, `docs/PRODUCT-STATUS.md`, and `docs/PILOT-ACCEPTANCE-CHECKLIST.md` before any future work.

## Background scope

The notes below record a proposed synthetic, role-based workflow test and evidence-capture design. They are background only; any execution requires Phase 3 activation and a current queue item.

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

## Integrated Test Harness (`main`)

- `backend/apps/api/src/scripts/phase3-qa-harness.ts` — synthetic-only stop-condition validator, disposable PostgreSQL guard, and sanitized report formatter.
- `backend/apps/api/src/scripts/phase3-qa-harness.test.ts` — harness assertions for stop conditions, disposable-cluster guards, report accounting, and tested commit capture.
- `backend/apps/api/src/scripts/test-phase3-workflows.ts` — seven runnable synthetic API/DB workflows and three explicit blocked cases.
- Current `main` baseline on 30 Nov 2026: commit `3808f5c`; fresh disposable PostgreSQL 17 run passed 7, failed 0, blocked 3. Payment confirmation assertion checks confirmed state, one learner-scoped receipt announcement, one `payment.confirm` audit row, and money replay rejection. Evidence school slug: `p3qab4dd582c88b3`.
- UI/device accessibility, consented live OTP/message delivery, and encrypted backup/isolated restore remain blocked. No real school data or live provider was used. This evidence does not pass Phase 0/1 or authorize school execution.
