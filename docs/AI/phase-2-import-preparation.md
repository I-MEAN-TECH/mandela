# Phase 2 preparation notes: learner and guardian import

**State:** historical reference only. Phase 2 is queued, not active; this document assigns no work and authorizes no branch. Read `docs/AI/README.md`, `docs/PRODUCT-TARGET.md`, `docs/DELIVERY-PHASES.md`, and `docs/PRODUCT-STATUS.md` before any future work.

## Background scope

The notes below record a proposed scope for a safe learner/guardian CSV import and synthetic acceptance cases. They are background only; any implementation requires Phase 2 activation and a current queue item.

## Must answer

- Inventory these current paths and mark current behavior vs proposal: `frontend/apps/web/src/app/app/settings/switch-import/SwitchImportClient.tsx`; the `createSwitchingImportAction` / `commitSwitchingImportAction` and `importLearnersCsvAction` functions in `frontend/apps/web/src/lib/api.ts`; the related admin endpoints in `backend/apps/api/src/web/web.controller.ts`; `mapSwitchRow`, `createSwitchingImport`, `commitSwitchingImport`, `importLearnersCsv`, and `importGuardians` in `backend/apps/api/src/web/queries.ts`; `switching_import` and RLS in `backend/db/school/028_lifecycle_platform.sql`; learner/guardian/link constraints in `001_schema.sql` and `017_admissions_curriculum.sql`.
- Recommend whether Phase 2 should replace the direct-write learner CSV path or harden the existing staged `switching_import` path. Treat guardian import separately; staff import is out of the scoped learner/guardian queue item unless the owner explicitly expands it.
- What columns are essential for the agreed pilot workflow, and which are optional or deferred?
- How does preview validate without writing learner, guardian, class, or link rows?
- How should duplicate learners, unknown classes, invalid dates/phones, ambiguous guardian links, blank values, and row-level errors be represented?
- How does an explicit commit avoid duplicate records on retry and report partial failure without silent loss?
- Which exact API, permission, transaction, RLS, and audit boundaries need confirmation from the current code before implementation?
- What synthetic disposable-PostgreSQL checks prove preview has no writes, commit accounts for every row, and retry/correction is safe?
- Which details require the named school's approved source format and therefore cannot be decided now?
- Set proposed maximum file bytes/rows, parser rules, duplicate/identity matching, transaction scope, retry/idempotency, staged-data retention/deletion, and the disposition of every source row. Do not turn proposed limits or matching rules into product behavior before approval.

## Required synthetic case table

Include a row for each case with columns: case ID; synthetic CSV input; initial DB state; preview expected core-table writes (normally zero; explicitly separate allowed staging metadata); commit expected learner/guardian/link rows and audit; row disposition and reason; retry/correction outcome; rollback expectation.

Cover duplicate headers/rows, duplicate admission number/UPI, existing learner create-vs-update requiring human review, unknown class, ambiguous/invalid dates, malformed quotes/embedded commas/newlines/BOM/CRLF, blank optional fields, sibling links/shared phone, phone collision/name mismatch, partly invalid files, concurrent number generation, lost commit response/replay, repeated commit of the same staged ID, commit of pending/failed state, and an injected mid-file failure.

Every source row must end as `created`, `updated`, `rejected`, `excluded`, or `duplicate`, with its original row number and a reason. Do not rely on an error list that loses row alignment.

## Constraints

- No schema migration, school contact, real/personal data, live message, or production deployment. Do not add dependencies without an exact reason and owner review.
- Do not assume CSV columns, curriculum, guardian matching rules, or school consent. Label unresolved choices.
- Treat `switching_import.raw` as sensitive learner/guardian data. Specify access, retention, and deletion; do not log raw CSV, phone values, or row payloads; never send a guardian message or set opt-in from an import. Specify role/API/RLS enforcement and whether a network retry returns the prior commit result without duplicate writes.
- Do not present the import as available until Phase 1 gates pass and Phase 2 is activated.

## Acceptance

The design names the existing code paths it inspected, distinguishes confirmed current behavior from proposals, covers preview/commit/retry/rollback/error accounting, and gives synthetic test cases with expected outcomes. It stays compatible with the user target: assisted onboarding, no silent loss, privacy minimization, school reconciliation before use.
