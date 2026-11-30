# Phase 0 and Phase 1 completion plan

## Objectives
Finish repository-controlled Phase 0 work and the owner-requested repository-only Phase 1 preparation. Keep both formal gates open; do not falsify school, legal, hosting, credential, or restore evidence.

## Phase 0
- [x] Re-read product authority and current state.
- [x] Run authenticated synthetic teacher attendance and bursar happy paths in a fresh disposable school; verify class switch, saved attendance, saved payment/receipt, and no horizontal overflow at 320px/390px/1440px where recorded. 30 Nov adds retryable attendance failure retention and successful replay recovery, and responsive fixed-nav scroll verification. Keyboard-only roster use, updated API error-copy browser confirmation, bursar failure/retry, and pilot-school sign-off remain open.
- [x] Correct unsupported public marketing claims; verify all public routes at 320px and accessibility.
- [x] Prepare a bounded pilot checklist template without asserting school approval.
- [x] Record current external blockers and verification limits in the queue/status.
- [x] Run current Phase 0 compile/build, interaction contract, theme, and diff checks.

## Phase 1
- [x] Run repository-only Phase 1 audit, security regressions, and safe disposable local checks under the owner-directed exception. No real data, production, or live provider use; neither formal gate is passed by this work.

## Safety
- Never read or load real learner data.
- Never touch production, existing `.devpg`, a shared database, live communication provider, or live subdomain.
- For RLS execution, use a unique fresh temporary database directory and port, verify both before start, and remove only that owned disposable directory after shutdown.
- Phase 0/1 repository gates are evaluated on their documented evidence. School agreement and real-data approval happen after repository readiness, before live pilot use.
- Latest recorded Phase 0 browser evidence: teacher attendance save and bursar receipt-creation happy paths passed with synthetic accounts; teacher first-sign-in keyboard and applied/rejected offline replay have fresh browser evidence. Attendance retryable failure, online API error, keyboard-only marking, and payment error/uncertain-save/retry remain open.
- Web production build passed again on 27 Nov 2026 (86 routes); public site build passed (17 pages).
- Latest Phase 1 repository-only checks: 26 assertions in the isolated RLS/Talk/outbox run, 13 API security regressions, API typecheck/build. Production, legal, backup/restore and school evidence remain absent as recorded in `docs/PRODUCT-STATUS.md`.

## 30 November 2026 update
- [x] Expand and rerun isolated PostgreSQL RLS assertions: guardian linked-only reads and write denials, plus principal cross-class attendance correction; fresh run passed 71 assertions. Evidence is in `docs/PRODUCT-STATUS.md` and `.planning/2026-11-25-phase0-phase1/rls-2026-11-30-principal.log`.
- [x] Reproduce retryable attendance failure retention and recovery: a network-aborted replay remained in the local queue; after network restoration, sync cleared it and announced completion.
- [x] Reproduce fixed mobile navigation positioning defect and fix it with opacity-only route animation; verified bottom-nav viewport attachment/clearance at 320px and 390px and desktop sidebar at 1440px.
- [ ] Verify the updated generic 5xx API error copy in the browser; the current browser runtime failed to launch because Windows reported insufficient paging-file capacity. Code change is present but acceptance is pending.
- [x] Add a pure error-copy helper and test red/green cases: internal 5xx details are hidden, useful 4xx details are bounded to 240 characters, and missing detail falls back to neutral copy. Test, web typecheck, and production build passed; browser acceptance remains open.
- [ ] Latest harness retry also failed before browser verification because Windows PowerShell/.NET could not initialize CoreCLR under memory pressure. The spawned services were stopped and their ports checked clear; generated synthetic directory `mandela-ui-test-1407bcae1c62` remains preserved after automated review rejected its recursive cleanup command. Do not reuse it.
- [x] Complete a fresh serial web production build and rerun web typecheck; build completed with 86 routes, typecheck passed. Navigation/payment helper checks, API security suite, theme check, and diff check also passed on 30 Nov; see `docs/PRODUCT-STATUS.md`.
- [x] Add the required AI collaboration entrypoint, system invariants, worktree/handoff rules, and safe later-phase preparation assignments; branches were created afterward at the owner's explicit request.
- [x] Owner then explicitly requested two parallel development branches. Created isolated worktrees `codex/mandela-phase2-import` and `codex/mandela-phase3-pilot-qa`, each at `736232c`; copied current authority docs and migrations 057–058 as read-only/untracked context. Draft code/tests may start with synthetic data; no merge, migration, real data, or production until the relevant gates pass.
- [ ] Keep Phase 0/1 gates open for keyboard-only roster checks, bursar error/uncertain-save/retry, cross-school API and other sensitive-role/write paths, privacy/legal approval, production login/secrets/monitoring, encrypted off-host backup and isolated restore.

## 27 November closeout update
- [x] Correct the RLS DELETE assertion to validate zero affected rows and rerun a fresh isolated cluster.
- [x] Scope both legacy learner roster policies, guardian links, and guardian profile visibility to assigned teacher classes; prove with synthetic fixture rows.
- [x] Rerun 21 RLS/Talk assertions, 13 API security assertions, API typecheck/build, and diff check.
- [ ] Keep the Phase 1 gate open: cross-school API checks, admin/principal and specialist role workflows, production login/recovery, legal/privacy review, production controls, off-host backup and restore are not evidenced.
- [ ] Keep Phase 0 open for remaining synthetic failure/offline/keyboard/payment retry and wider authenticated acceptance evidence; school interviews and agreement happen after repository readiness.
- [x] Fix Talk worker null audit entity id using per-message outcome records; verify simulated sent/failed outcomes and no duplicate audit on repeat drain in the disposable suite.
- [x] Expand the final fresh RLS/Talk suite to 21 assertions; no outbound messages were sent.
- [x] Refresh current web/site production builds, all package typechecks, theme scan, web navigation/payment helper tests, login/attendance URL helper tests, and diff check.
- [ ] Reopen the synthetic authenticated UI harness and verify first-sign-in keyboard behavior, attendance failure/offline replay announcement, and bursar error/retry/desktop behavior.
- [x] Verify synthetic teacher first-sign-in by keyboard, outbox applied/rejected attendance replay, refusal copy, and bursar desktop + empty-amount validation; see `docs/PRODUCT-STATUS.md`.
- [x] Fix staff-owned offline outbox RLS and verify the replay and isolation on a fresh disposable PostgreSQL 17 cluster (26 assertions).
- [ ] Keep Phase 0/1 gates open for attendance retryable/API/keyboard checks, payment API/uncertain-save and pilot reconciliation, broad role/security matrices, production/legal/backup/restore evidence.
- [x] Extend and run fresh isolated RLS checks for teacher/bursar learner and guardian-link denials, counter admissions writes, and principal learner/link/inquiry writes (39 assertions passed).
- [ ] Leave broad Phase 1 RLS item open for principal attendance writes, other sensitive tables and roles, cross-school API checks, and full write matrices.
- [x] Complete guardian linked-only read and write-denial matrix across learner, links, fees, payments, M-Pesa, assessments, messages, library loans, and consent; fresh isolated PostgreSQL run passed 70 assertions on 30 Nov and owned test directory was removed.
- [x] Verify principal can correct attendance across class assignments; fresh isolated RLS run passed 71 assertions on 30 Nov.
- [ ] Keep access-control gate open for all remaining role/table paths and cross-school API requests.
- [ ] Resume synthetic UI verification: attendance retryable failure retention, online API failure, keyboard-only attendance; bursar API error/uncertain save/retry; responsive shell safe-area, focus, and role destinations.
- [ ] Investigate and close repository-only Phase 1 access-control, audit, operations, privacy-documentation, backup/export implementation findings; keep external environment/legal evidence as explicit gates.
