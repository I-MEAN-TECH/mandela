# Mandela Delivery Phases

> **Single delivery queue:** This replaces `DEV-PHASES.md`, `BUILD-PHASES.md`, and the build sequencing in older blueprints. Product target: `docs/PRODUCT-TARGET.md`. Verified capability evidence: `docs/PRODUCT-STATUS.md`.
>
> **Planning date:** 30 November 2026 · **Near-term objective:** finish and verify the bounded pilot-ready product before inviting schools. Only after the Phase 0/1 gates pass, offer one school a founder-assisted, no-fee first-term evaluation; consider paid use in term two only after agreed acceptance and written terms. This is not a commitment to a calendar date or a complete school ERP.

## Rules for this queue

- Work one phase at a time. A phase advances only when its gate has current evidence against the current commit and a named school workflow.
- A checked box means the exact evidence is linked or recorded. Old logs, schemas, route presence, mock data, and “works on my machine” do not pass a current gate.
- Any new feature, code change, migration, public claim, or deployment must have a line in this queue before work begins. Add the line and reason first.
- Fix trust, data safety, privacy, import correctness, and pilot-critical workflows before adding breadth.
- Do not start the next phase because the calendar says so. If a gate fails, fix it, reduce pilot scope transparently, or move the pilot date.
- No real student data until security, privacy terms, access controls, and a restorable backup have passed.
- Keep the theme, database money representation, and UI laws in `AGENTS.md` and `docs/SIMPLICITY.md`.

## Owner decision — 27 November 2026

The owner clarified that Mandela must be built and made pilot-ready before approaching a school for live use. A school must not be asked to finish core development. The intended later offer is one free term with assisted onboarding; a second, paid term is considered only after the school accepts the agreed results and approves written pricing/terms. Discovery with schools remains necessary before making market claims, but it is not an implementation dependency for Phase 0/1 completion. This decision supersedes older wording that made a named school's agreement a Phase 0 gate. Real learner data is still prohibited until Phase 1 privacy, access-control, and restore safeguards are verified.

## Phase 0 — Product and evidence lock

**Window:** 25–30 November 2026 · **Status:** in progress · **Goal:** stop scope drift and agree what January means.

- [x] Write the first customer hypothesis, product promise, assisted-pilot model, and explicit deferrals in `docs/PRODUCT-TARGET.md`.
- [x] Establish one delivery queue and AI authority rules.
- [x] **Complete teacher first-sign-in navigation:** synthetic teacher first sign-in was opened, the primary action was activated with keyboard Enter, and the role dashboard loaded. The subsequent `/app/start` request rendered the dashboard without the one-time prompt; the teacher's attendance route remained reachable. Verified 27 Nov 2026 on the isolated demo tenant. This is local demo evidence, not school acceptance.
- [x] **Show the actual outbox refusal reason:** an empty attendance payload was rejected; the attendance row showed the server refusal and the shared banner said `1 op refused: empty marks payload`, not the unrelated money warning. Verified 27 Nov 2026 in the synthetic browser.
- [ ] **Pilot UI slice — teacher attendance (implementation complete; acceptance partial):** `/app/mark` supports explicit unmarked/present/late/absent/excused states, class selection, save/error/offline feedback, and phone-first learner rows. Preserve the existing API and `@mandela/ui` theme. Synthetic browser evidence: Grade 7 Blue six-learner roster; all six marks saved; offline save replayed and the queue cleared with “Attendance synced”; rejected replay showed an attendance error and a specific refusal; no horizontal overflow at 320px, 390px, or 1440px. Remaining acceptance: force a retryable network failure and prove the item remains queued, exercise the online API error path, keyboard-only attendance marking, and verify class authorization/corrections with a pilot teacher before live use.
- [ ] **Return actionable API errors to school users (implementation changed; browser acceptance pending):** the online attendance authorization failure displayed raw `Request failed (500)`. The shared Next.js API client now uses neutral copy for 5xx and bounded API messages for 4xx. Acceptance: reproduce the online attendance failure and confirm the new copy, confirm no stack trace/secret leaks, and verify attendance and bursar errors remain accessible. Tradeoff: server details remain in logs, not user-facing messages. The browser harness became unavailable during the retest, so this is not marked complete.
- [x] **Clear attendance queued state after successful replay:** on synthetic applied replay, local outbox count reached zero and the attendance row announced “Attendance synced.” Empty marks replay was visibly rejected with row-level error and accurate shared-banner reason; offline retry left its queued operation present. Verified 27 Nov 2026. The Phase 1 outbox ownership migration and RLS regression coverage are tracked separately below.
- [ ] **Responsive app shell (implementation complete; acceptance partial):** phone bottom tabs for role sections and an accessible “More” menu are implemented; desktop sidebar remains. The navigation contract passed and authenticated synthetic teacher pages had no horizontal overflow at 320px, 390px, and 1440px. Remaining acceptance: verify safe-area and fixed-bar clearance across role routes/devices, screen-reader active-route announcements, and the full destination set with a school account.
- [x] **Keep fixed phone navigation attached to the viewport:** authenticated browser inspection reproduced the route template transform creating a containing block for fixed bottom navigation. Replaced the route transform transition with an opacity-only fade. Verified after change: at 390px, nav stayed at viewport bottom while document scrolled to its end, with content clearance; at 320px, nav stayed within viewport without horizontal overflow; at 1440px, desktop sidebar remained visible and mobile nav hidden. Synthetic teacher session, 30 Nov 2026. Broader safe-area, screen-reader, destination, and role-route checks remain in the responsive-shell item.
- [ ] **Pilot UI slice — bursar payment entry (implementation complete; acceptance partial):** synthetic authenticated bursar completed learner selection, Ksh 100 amount, M-Pesa proof, review, save, and receipt generation. On 27 Nov the payment workspace fit 320px, 390px, and 1440px with no horizontal overflow; submitting an empty amount exposed an accessible validation error. Remaining acceptance: server/API failure, uncertain-save and retry behavior, plus receipt/ledger reconciliation with a pilot bursar. No live payment rail was used.
- [x] **Public pilot offer and claim correction:** remove unvalidated per-learner prices, self-serve/signup promises, fabricated savings/typical results, unsupported service levels, and unverified communication/export/security claims from public pages. Describe the founder-assisted 1–3 school pilot and link only to confirmed contact paths; if no contact is verified, state that pilot enrollment is not open rather than inventing details. Acceptance: public pricing, home, school, product, contact, parent, teacher, about, legal, and metadata claims map to current evidence or are explicitly labeled as proposed; no placeholder phone/email or fictional school results; no nonfunctional language toggle; mobile navigation controls are at least 48px. Design: `docs/superpowers/specs/2026-11-25-public-pilot-claims.md`; plan: `docs/superpowers/plans/2026-11-25-public-pilot-claims.md`.
- [ ] After the pilot-ready system passes Phases 0/1, speak with at least three candidate school decision-makers and two daily users; record current process, switching concern, must-have workflows, price reaction, and interest in the proposed free first term. This discovery validates the product; it does not fund or replace core implementation. Label evidence by date.
- [ ] After Phases 0/1 pass, select a named evaluation school and accountable contact; agree curriculum, term dates, approximate roll, connectivity, devices, data source, parent channel, first-term support, acceptance measures, and written data-processing terms before provisioning real records.
- [x] Compare every public pricing, contact, privacy, and feature claim with code and current evidence. Unsupported prices, outcomes, service/privacy guarantees, self-serve signup, and placeholder contact details are removed; the remaining offer is labeled as an unpriced, closed pilot. Evidence: `docs/PRODUCT-STATUS.md` and `.planning/2026-11-25-pilot-build-loop/`.
- [ ] Approve the school’s pilot workflow and acceptance checklist before importing real records.
- [x] **Prepare a blank pilot acceptance checklist template** so a named school can agree its workflows and thresholds before any data migration. Template: `docs/PILOT-ACCEPTANCE-CHECKLIST.md`. This is not school approval or authorization to load real records.

**Gate:** the pilot target, first-term assisted evaluation model, acceptance template, public claims, and repository-owned pilot UI slices are defined and locally verified. School interviews and agreement happen after the product is ready and before real data/provisioning; a missed school conversation does not redefine implementation completion, but does block recruitment claims and live pilot use.

## Phase 1 — Trust, security, and operating floor

**Window:** 1–7 December · **Status:** in progress · **Goal:** prove it is safe to test with one school.

- [ ] Audit authentication, session lifecycle/revocation, account recovery, tenant resolution, proxy headers, control-plane endpoints, secrets, and production configuration at the current commit.
- [x] **Remove the unreferenced legacy login server actions:** current browser sign-in uses `/api/auth`, while `loginStaff` and `loginGuardian` in `api.ts` had no callers and set a 30-day cookie without `Secure` or tenant forwarding. Removed the alternate actions, kept logout, added `test:auth-boundary`, and verified its red/green behavior, a source search with no remaining references, and web typecheck on 30 Nov 2026. Tradeoff: any external consumer of these undocumented internal exports must move to the supported `/api/auth` route.
- [ ] **Harden browser-facing response headers (policy implemented; runtime acceptance partial):** web and site Next configs now share baseline headers and CSP in report-only mode; HSTS is emitted only when both production and `MANDELA_TLS_VERIFIED=true`. The policy unit test and both app typechecks pass. Remaining acceptance: production builds plus response-header/browser checks on auth, PWA, print, and OTP proxy routes; inspect CSP reports before enforcement and verify the production TLS origin. Tradeoff: report-only CSP detects policy mismatches without blocking pages; this does not prove overall security.
- [ ] **Refresh authorization from the current staff/guardian record for each API request:** never trust a long-lived signed role/active claim after an account role or status change. Acceptance: an already-issued token reflects a staff role downgrade immediately, inactive staff/guardians are denied, tenant binding remains enforced, and current behavior is covered by a repeatable security regression check. Tradeoff: one principal-state lookup per authenticated API request until a revocable session store is implemented.
- [ ] **Fail closed on unknown production tenant hosts:** disable the development default-tenant fallback in production while preserving explicit local fallback behavior. Acceptance: production hostless/unknown-school requests resolve no school; a known provisioned host still resolves its own tenant; explicit override tests are clear and repeatable. Tradeoff: production must provide the school host on every tenant-scoped request.
- [ ] **Do not claim guardian OTP delivery until it exists:** the current request path stores a verifier but has no delivery sender. Acceptance: production receives a clear unavailable result (no false “sent” state or unnecessary stored code); non-production behavior remains explicitly development-only; the login page does not show demo identities in production. Tradeoff: guardian OTP is unavailable for production pilots until a real, consented delivery path is built and tested.
- [ ] **Owner-directed repository-only Phase 1 preparation (25 Nov 2026):** the owner explicitly requested Phase 0 and Phase 1 work in one task. Permit static code/docs audits and disposable local checks while Phase 0 evidence is still being gathered; do not mark either gate passed, load school/learner data, touch production, or run live integrations. Acceptance: each finding has scoped evidence and a safe disposition; any database check is constrained to a fresh, uniquely named disposable local cluster/database and cleaned up afterward. Tradeoff: early risk discovery only; no pilot data use or release authorization.
- [ ] Run and extend tenant isolation and RLS checks for every pilot role and pilot data path, including writes, cross-school access, role changes, and sensitive records.
- [ ] Confirm audit coverage for payment, learner, guardian, staff, consent, and role changes; document any remaining limitation.
- [x] **Ensure Talk delivery outcomes produce valid, per-message audit records:** synthetic API startup showed the worker attempted an aggregate `talk.send` row with `entity_id = NULL`, violating the audit table `NOT NULL` constraint. Acceptance: each queued message transitioning to sent/failed creates one message-keyed audit row; competing/stale updates are not counted. Verified 27 Nov 2026 by a fresh isolated simulated send and missing-phone failure; each had one audit row after a repeated drain. No external provider was used. Tradeoff: one append-only audit row per delivery instead of one aggregate count row.
- [x] **Fix Talk send audit parameter typing:** the original aggregate insert was replaced with the per-message audit write above, using explicit parameter types. The worker no longer inserts a null `entity_id`; the replacement query and both delivery outcomes passed on a fresh synthetic PostgreSQL cluster.
- [x] **Scope offline outbox replay to its staff owner and allow the bounded attendance replay insert:** the old policy compared a staff UUID with the device UUID and denied valid attendance replay. Migration `058_offline_outbox_scope.sql` adds staff ownership, limits ordinary staff to own SELECT/INSERT, and removes generic update/delete. Fresh isolated PostgreSQL 17 run on 27 Nov passed 26 assertions including replay, attendance insert under assigned-class policy, one audit, duplicate idempotency, other-staff invisibility, and spoofed-owner denial. Synthetic browser replay cleared the local queue. No real data or external service was used.
- [x] **Restrict guardian RLS policies to intended read paths:** migration 057 limits guardian reads to linked learners and their payments, M-Pesa transactions, published assessments, messages, library loans and consent; profile writes remain protected by the explicit preference trigger. Fresh isolated PostgreSQL 17 run on 30 Nov passed 70 assertions including linked-only visibility and guardian INSERT/UPDATE/DELETE denials across learner identity/links, fees, payments, transactions, consent, messages, assessments and loans, while preserving email update. Evidence: `.planning/2026-11-25-phase0-phase1/rls-2026-11-30.log`. Tradeoff: guardian writes remain limited to explicitly supported profile preferences and API-mediated features.
  - [ ] **Harden pilot learner/link/attendance RLS commands:** command-scoped policies now separate read from write on learner, guardian links/profile and attendance. Acceptance: ordinary staff read only pilot data their role needs; teacher attendance insert/update is assigned-class scoped; teacher/bursar cannot mutate learner identity or guardian links; attendance delete is denied to the generic staff mark path; principal and admissions writes remain available. Fresh isolated PostgreSQL 17 run on 30 Nov passed 71 assertions including teacher/bursar forbidden writes, counter inquiry/learner creation with guardian-link denial, principal learner/link/inquiry and cross-class attendance correction. Existing checks also cover guardian, assigned-class attendance, outbox replay, and Talk. Keep this item open: API-level cross-school requests, other sensitive role tables, staff permission matrix and full write matrices still need evidence. Tradeoff: specialist non-pilot role workflows remain unverified and must not be treated as cleared.
- [ ] Complete the school–Mandela data-processing terms, privacy notice, retention/deletion and export process, incident/breach contact path, and required ODPC registration review with qualified Kenya advice.
- [ ] Configure production TLS, domain, environment secrets, error/health monitoring, encrypted off-host backups, and restricted operator access.
- [ ] Run a restore drill into an isolated database and reconcile record counts; keep timestamped evidence.

**Gate:** no unresolved critical/high tenant or access-control defect on pilot paths; all pilot roles pass security checks; production login/recovery works; signed terms and required privacy steps are complete; restore drill passes. A design review or source scan alone does not pass.

## Phase 2 — Pilot onboarding and data migration

**Window:** 8–14 December · **Status:** queued · **Goal:** move the selected school into a usable, reconciled workspace.

- [ ] Provision the school, subdomain, admin, role grants, and database through the documented repeatable path; record any manual operation.
- [ ] **Parallel Phase 2 draft branch:** develop the staged learner/guardian import against synthetic data on `codex/mandela-phase2-import`. Read `docs/AI/phase-2-import-preparation.md` first. Draft UI/API/query code and repeatable tests are allowed on that isolated branch while Phase 0/1 proceeds. No real records, live messaging, production rollout, or schema migration. Do not merge until Phase 1 passes, Phase 2 is activated, and the draft is rebased/reviewed against the current checkpoint. Tradeoff: draft code may need changes after the gates and named school's source format are agreed.
- [ ] Configure curriculum, academic year, term, classes, and fees required by the named school.
- [ ] Import learner, guardian, and staff data with preview, validation, duplicate resolution, rejected-row report, and a safe correction/re-run procedure.
- [ ] **Import safety implementation:** replace or harden the direct-write learner CSV path using staged preview/validation/review and explicit commit; report row outcomes and preserve safe retry/correction. Preserve current auth/RLS, avoid raw personal data in logs, and do not bulk-message guardians. Acceptance: preview performs no learner/guardian core-table writes; duplicate/unknown class/invalid date and phone values are explicit; commit requires deliberate confirmation; partial failures are accounted for; disposable-database tests prove rollback/retry before school use. Draft implementation may be developed only in the parallel branch; integration remains gated.
- [ ] Reconcile source totals and sampled learner/guardian relationships with a school representative; obtain their sign-off before use.
- [ ] Invite a small group of staff; verify least-privilege access with each actual role.
- [ ] Deliver task-based orientation and a simple support route; record how much help each person needed.

**Gate:** all source rows are accounted for; school signs off class, learner, guardian, and opening balance counts; no accidental live parent messages; staff access is correct; an operator can repeat or safely repair setup.

## Phase 3 — Pilot workflow verification

**Window:** 15–23 December · **Status:** queued · **Goal:** test normal work with real users before relying on the product.

- [ ] Teacher marks and corrects attendance from a common Android phone on the school’s actual network.
- [ ] **Parallel Phase 3 synthetic test branch:** build synthetic workflow verification scripts on `codex/mandela-phase3-pilot-qa`, using `docs/AI/phase-3-workflow-preparation.md`. Test harness and test-only code are allowed while Phases 0/1 proceed; do not change production behavior, contact/provision a school, load real data, or use a live provider. Do not merge/run against a school until Phase 0/1 passes and the school authorizes the test. Tradeoff: synthetic scripts do not replace actual device/user acceptance.
- [ ] Bursar records, confirms, corrects, and explains cash/bank/M-Pesa-recorded payments as supported; verify receipts and statements against agreed examples.
- [ ] School lead reviews attendance, fee exceptions, and audit history; verify the items they need are understandable and permission-appropriate.
- [ ] Parent view/message tested with a small, consented group and verified delivery; no bulk messaging until the school approves copy, recipients, and opt-in basis.
- [ ] Exercise duplicate/retried writes, lost connectivity during supported flows, wrong-class/role access, and common correction paths.
- [ ] Record completion time, errors, workarounds, support interventions, and user confidence; fix pilot blockers before adding scope.

**Gate:** pilot acceptance checklist passes on actual devices and accounts; no unexplained fee/attendance mismatch; no unresolved high-severity privacy/security defect; school users can complete the agreed workflows with only planned onboarding support, without a developer taking over routine school work. Expand only if the named school explicitly needs another workflow.

## Phase 4 — January pilot go/no-go

**Window:** 24–31 December · **Status:** queued · **Goal:** make an evidence-based decision on January installation.

- [ ] Run the exact-current-commit typechecks, production builds, security/RLS suites, import and payment regression checks, browser/mobile viewport pass, and production configuration checks.
- [ ] Verify the school subdomain, TLS, sign-in/recovery, monitoring, support contact, backup schedule, restore path, export, and rollback/deactivation process.
- [ ] Verify no demo accounts/data, simulated OTP, simulated WhatsApp, development secret, or misleading trial/price/feature claim is exposed in the pilot environment.
- [ ] Agree pilot period, supported workflows, included service/support, fee/payment terms, data ownership, exit/export, named contacts, and incident escalation with the school.
- [ ] Review owner/operator support load and the school’s sign-off; write the go/no-go decision and remaining known limitations.

**Gate:** school and Mandela owner both approve the bounded pilot; all release gates have current evidence; unresolved limitations are written and accepted; a rollback and human support route exist. Otherwise delay or run a no-real-data demo.

## Phase 5 — Repeatability and self-serve decision

**Window:** after the January pilot · **Status:** later · **Goal:** decide whether assisted onboarding can safely become self-serve.

- [ ] Repeat provisioning and migration with at least three different schools through the same documented flow.
- [ ] Measure operator minutes, import error rates, support requests, activation time, successful first attendance/payment, and retention through a school cycle.
- [ ] Validate willingness to pay and costs before committing to public pricing, trial length, or automated billing.
- [ ] Only then consider automated self-serve provisioning, in-product subscription collection, custom domains, and volume onboarding.

**Gate:** see the self-serve gate in `docs/PRODUCT-TARGET.md`. No date is promised in advance.

## Deferred queue — no active work without new evidence

- Native Expo and Tauri apps.
- New specialist roles, broad module expansion, and school-specific bespoke features.
- AI scoring, risk prediction, automated decisions, or automated messages to families.
- Multi-school group console and advanced analytics.
- M-Pesa STK initiation, additional payment rails, and live WhatsApp expansion beyond a proven pilot requirement.

An item moves out of deferred only after the pilot evidence identifies the user, problem, expected outcome, acceptance measure, privacy/security impact, and capacity tradeoff; then add it to a dated phase before implementation.
