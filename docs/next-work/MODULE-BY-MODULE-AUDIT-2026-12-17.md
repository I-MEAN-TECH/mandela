# Mandela module-by-module product audit

**Prepared:** 17 December 2026
**Code reviewed:** `d280e74` (`main`) plus the current documentation worktree
**Purpose:** turn the existing product, school research, and current routes into a concrete checklist for what to add, fix, verify, or defer.
**Decision status:** analysis and product requirements only. This is not a release sign-off or an instruction to implement every item at once.

For a compact task-to-skill and tool guide for AIs working from this audit, see [`AI-SKILLS-AND-TOOLS.md`](AI-SKILLS-AND-TOOLS.md). The audit remains the product requirements source; the companion guide only routes implementation work to relevant skills and tools.

## Executive summary

Mandela has many screens and API actions. The main gap is not a shortage of modules: it is whether the most important school jobs can be completed correctly, safely, and repeatedly from setup through correction and export. Several screens have working create/edit/approve actions, but those actions do not establish that a whole school workflow is ready.

The right next work is to make a small number of workflows trustworthy:

1. **Provisioning and access:** a school workspace can be created by the supported assisted process; named staff receive only the role the school approved; recovery, audit, tenant boundaries, and operator access are proven.
2. **People setup:** staff can create or import classes, learners, guardians, and staff records, preview errors, link families, and reconcile counts without silent writes or duplicates.
3. **Daily teaching:** a teacher can view their assigned classes, mark/correct attendance with clear save/sync status, prepare a lesson/task, and capture curriculum-appropriate evidence.
4. **Fees:** the bursar can define effective-dated class/stream charges, issue bills, record and confirm payments, correct mistakes with traceable reversals, and reconcile learner statements to school totals.
5. **School operations and exit:** staff can complete only the desks the pilot needs; leaders can review a searchable audit trail; the school can export records and restore a backup before relying on the system.

**Do not add another top-level module as the next step.** Complete and verify the high-value actions inside People, Academics, and Finances first. Keep specialist operations available where implemented, but do not advertise every route as a ready school workflow.

### Fit to the supplied 20-school plan

The attached plan targets 30 qualified private-school prospects and 20 active schools by the end of 2027, starting with owner-led private primary/junior schools (about 100–500 learners as a hypothesis) and a founder-assisted one-term evaluation. It defines “active” through named owners/champions, agreed scope, staff using workflows in the last 30 days, repeat weekly staff use, and no unresolved critical blocker. The product work should therefore optimize for an onboarding path, weekly teacher attendance and bursar reconciliation, staff support, and proof of export/restore—not raw module count. Keep prospects, demos, pilots, onboarded schools, active users, and paid/renewed schools as separate records and metrics. Do not turn the plan’s 20-school target into a forecast or readiness claim. The later self-serve gate requires repeatable setup across at least three schools plus recovery, safe import, access, backups/export, billing/terms/support. Source: user-supplied attachment, “Mandela: school growth and 20-school plan,” 17 Dec 2026; product authority in [`PRODUCT-TARGET.md`](../PRODUCT-TARGET.md).

### Highest-priority findings from source review

- **P0 access-control design review:** the public staff registration flow uses one school join code and lets the joining user select a role from the published list. The API blocks self-registration as `admin`, but permits selecting roles such as `principal` and `bursar`. Replace or gate this with a role-bound, single-use invitation or school-admin approval before real staff accounts are allowed. See [`RegisterClient.tsx`](../../frontend/apps/web/src/app/register/RegisterClient.tsx), [`web.controller.ts`](../../backend/apps/api/src/web/web.controller.ts), and [`queries.ts`](../../backend/apps/api/src/web/queries.ts).
- **P0 real-data gate:** learner CSV import from the People register is still a direct-write action; the separate Switching Import flow is staged, but it does not make the People CSV flow safe. Use the staged preview/reconcile/commit pattern for all learner imports before real data.
- **P0 integrity gate:** prove fee structure revisions, payment corrections, duplicate/retry behavior, and the statement/bursar reconciliation on synthetic cases. Existing code includes reversal and audit paths, but this audit did not replay every path against a fresh database.
- **P1 code defect:** Admissions “Log another” is visibly wired to an empty click handler, so the success action does nothing. The 16 Dec audit said it found no dead handlers while reviewing the plain-form files; this source pass found a dead secondary success action in one of those files, so that earlier check did not catch every control. See [`AdmissionsClient.tsx`](../../frontend/apps/web/src/app/app/people/admissions/AdmissionsClient.tsx#L577).
- **P1 curriculum gap:** current curriculum setup supports named packs and curriculum-specific assessment configuration, but the complete teacher evidence → moderation/approval → report → learner/guardian view chain is not verified for CBE/CBC, Cambridge, or IB. Do not claim KICD/KNEC/Cambridge/IB integration or approval.
- **P1 sensitive-data gap:** learner admission captures health-related details. Separate essential emergency information from general enrollment, explain purpose and access, make fields optional where lawful/necessary, and scope them to authorized care staff. Do not expose counselling, infirmary, guardian contact, or financial details broadly through a combined “360” profile.
- **P1 operations gap:** the route catalogue is broader than the verified click-through evidence. The 16 Dec audit verified selected pages and two learner workflows, while explicitly leaving most module buttons, non-admin roles, and phone layouts unclicked.

## How to read this audit

- **Observed in current source** means the route/component/API action exists at the reviewed commit. It does not mean it passed a school workflow.
- **Prior evidence** refers to the dated repository record [`AUDIT-2026-12-16.md`](../AUDIT-2026-12-16.md) and [`PRODUCT-STATUS.md`](../PRODUCT-STATUS.md). Those checks are historical evidence, not a new browser run for this document.
- This pass reviewed the route map, page/client source, relevant API/controller functions, existing status and queue, and official curriculum/data references. It did not use a live school, real learner records, or live payment/message providers. The authenticated browser helper was unavailable in this environment, so the audit is source-based rather than a fresh visual or click-through test.
- Source/API links below are representative entry points for each workflow. The application has additional adjacent components and routes; the list is intended to identify the whole current product surface without pretending every control was clicked.

## Curriculum and school-operations research

### Kenya CBE/CBC

KICD publishes curriculum designs by level, grade, and learning area, with separate regular and special-needs resources. KICD materials organize CBE around learning areas and outcomes and include strands/sub-strands, learning experiences, assessment approaches, values, competencies, and contemporary issues. Senior School is organized around STEM, Social Sciences, and Arts & Sports Science pathways. KICD also publishes adapted grade-based and stage-based pathways for learners with special educational needs. See [KICD curriculum designs](https://kicd.ac.ke/cbc-materials/curriculum-designs/), [Senior School designs](https://kicd.ac.ke/cbc-materials/curriculum-designs/senior-school-designs/), and [SNE designs](https://kicd.ac.ke/cbc-materials/curriculum-designs/sne-curriculum-designs/).

KNEC’s 2026 KJSEA regulations say KJSEA is intended to measure competence, provide feedback, and guide Senior School pathway choice. They describe a 2026 score composition of KJSEA summative 60%, Grade 7/8 school-based assessment 20%, and KPSEA 20%, and say results are not collapsed into one aggregate score for pathway placement. The 2026 candidate registration notice requires Grade 9 learners to be registered afresh and heads of institution to verify prior KPSEA/equivalent and Grade 7/8 SBA records. These are year- and assessment-specific rules; Mandela must store the rule/source/version and effective year rather than hard-code this weighting as a universal curriculum formula. See [KJSEA regulations](https://www.knec.ac.ke/wp-content/uploads/2026/02/KJSEA-REGULATIONS.pdf) and [2026 registration notice](https://www.knec.ac.ke/wp-content/uploads/2026/02/REGISTRATION-OF-CANDIDATES-FOR-THE-2026-KJSEA-AND-KPLEA.pdf).

KNEC describes assessment evidence as more than exam marks: assessment tools can include rubrics, portfolios, performance tasks, demonstrations, observations, and learner progress records. The school is expected to report progress through the School Year Report and manage/upload official assessment records through KNEC’s own process. Mandela should help schools organize evidence and completeness, but should not imply that its generated report replaces the official KNEC portal or official result. See the [KNEC KPSEA/KJSEA user guide](https://www.knec.ac.ke/wp-content/uploads/2026/02/KPSEA-KJSEA-USER-GUIDE-1.pdf) and [KNEC CBA portal](https://cba.knec.ac.ke/).

### Cambridge and IB examples

Cambridge Primary and Lower Secondary combine teacher-led classroom assessment with stage-based progression tests and optional external checkpoint assessments. Cambridge emphasizes reporting individual and group strengths/needs so teaching can be adjusted. That is a different record model from merely storing a single exam mark. See [Cambridge progression tests](https://www.cambridgeinternational.org/support-and-training-for-schools/support-for-teachers/teaching-and-assessment/progression-tests/) and [Cambridge Lower Secondary assessment](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-lower-secondary/assessment/).

The IB Middle Years Programme uses eight subject groups, subject objectives/criteria, interdisciplinary units and a long-term project; optional external assessment and internally assessed work have separate rules. IB also expects school policies for inclusion and assessment access arrangements. Do not map IB criterion levels into Kenyan CBE levels by renaming them. See [IB MYP curriculum](https://www.ibo.org/programmes/middle-years-programme/curriculum/) and [MYP assessment](https://www.ibo.org/programmes/middle-years-programme/assessment-and-exams/).

### What the comparison means for Mandela

The existing curriculum-as-data direction is useful, but the product must distinguish a curriculum definition from a school’s chosen learning areas, teaching plan, assessment evidence, grading policy, and official external-exam requirements. For a first pilot, select and prove one CBE/CBC segment with the school. Keep other curricula configurable in the architecture, but defer support claims until a complete workflow has been checked with a school that uses that curriculum.

Minimum curriculum model requirements before claiming broad support:

- Curriculum/provider, version, level/stage, learning area/subject, school academic year, and effective dates.
- Learning outcomes and optional strand/sub-strand hierarchy, not an assumed one-size-fits-all subject tree.
- Assessment scheme version with criterion/scale, descriptors, assessment type, weights only where the official rule requires them, and source/effective year.
- Evidence type, rubric/criterion ratings, narrative feedback, attendance/participation where appropriate, teacher attribution, moderation/approval state, and correction history.
- Printable/exportable report renderer for each configured scheme with named source columns and a safe “not assessed/missing/approved” state.
- Senior pathway and subject choices where the curriculum requires them; no automated learner placement recommendation without a human-controlled decision and explicit product approval.
- Adapted/stage-based SNE progression and access arrangements only after a privacy and workflow review with qualified educators; do not use a generic “special needs” flag as a diagnosis.

## Cross-module requirements: every form, table, button, and log

Use this as the acceptance checklist for any current or future screen.

### Lists and tables

- Define a primary key/identity users can recognize, sort order, search scope, filters, pagination, page-size behavior, and whether totals describe the filtered set or all records.
- Show date, term, school year, class/stream and status context wherever needed to interpret a row.
- Provide loading, no-record, no-filter-match, API-error/retry, and partial-data states. A blank table is not enough.
- Give each row a clear next action and a safe detail view. Destructive or money-changing actions need a review step, a reason where material, and a confirmation showing the exact affected record/count.
- Keep mobile record cards semantically equivalent to desktop columns; preserve actions, keyboard access, accessible headings, and screen-reader names.
- Export only the currently intended scope, guard spreadsheet formula injection, include a generated timestamp and school/term scope, and log who exported sensitive data.
- Use server-side search/pagination for large school lists; client-side filtering of a capped, partial collection must not look like a complete school register.

### Forms and commits

- State which fields are required and why, accepted formats, whether data is sensitive, and who can see it. Use the shared field/error patterns and retain entered values after a failed request.
- Make create vs edit vs archive vs reverse distinct. Do not implement historical financial correction by overwriting a posted amount.
- Disable duplicate submissions; define what happens when a response is lost; use idempotency keys on non-repeatable writes and show `saving / saved / queued / failed / needs review` accurately.
- Preview bulk changes, enumerate rows created/updated/skipped/rejected, reconcile counts to the source, and define retry and rollback/correction behavior before commit.
- For a workflow needing approval, capture requester, approver, decision, timestamp, reason, and the immutable original request.
- On success, show the saved object/result and a useful next action. Review success-screen actions for no-op handlers; Admissions “Log another” is one confirmed example.

### Audit and operational logs

Keep a user-facing **audit trail** distinct from technical/application logs. For important changes, record actor ID and role, action, affected entity/ID, timestamp in a consistent timezone, before/after or safe diff, reason, request/correlation ID, approval chain, and source workflow. Include attendance corrections, learner/family/class changes, fee-structure revisions, posted payment reversals, consent, role/access changes, imports, exports, message delivery attempts, and administrative configuration.

Never place raw child medical notes, passwords, join codes, provider secrets, or full payment credentials in technical logs. Logs need search/filter by date, actor, module, entity and action, a retention/access policy, and an export policy. Audit events must be append-only or otherwise tamper-evident; correction is a new event, not erasure of the original history.

## Module-by-module audit

### 1. Overview — `/app`

**Current surface:** the route provides an Admin pulse and role-aware staff/parent content, announcements, quick actions, recent activity/approvals, and module entry points. It is not yet one consolidated shared Overview with one stable content structure for all staff roles; the landing content varies by role.

**Keep/fix/add:** keep it short and action-oriented. Define every KPI’s formula, date window, source, empty state, and permitted audience. Separate school-level totals from class-level views. Add a small “needs attention” queue with links only to allowed tasks; keep actions idempotent and show why a card appears. Ensure recent activity entries identify actor/action/time and open the appropriate detail. Avoid charts without a time/comparison question. Add keyboard and mobile route walkthroughs for each offered role.

**Acceptance to call it done:** principal/admin, teacher, and bursar see an accurate same-school summary with role-safe data; each quick action resolves to a real route; no KPI contradicts its source ledger; empty, error, and stale-data states are distinguishable. Source: [`app/page.tsx`](../../frontend/apps/web/src/app/app/page.tsx), [`queries.ts`](../../backend/apps/api/src/web/queries.ts).

### Role-specific task routes that still need the same checks

The code’s default role lists are: Admin (Overview, Finances, People, Academics, Operations, Care, Inbox, Insights, Homework, Class, Settings); Bursar (Today, Finances); Driver (Today, Transport); Parent (Home, Pay, Homework, Messages, Profile); Counter (Today, Finances, Visitors, Inquiries, Directory); Teacher (Today, Mark, Homework, Messages, Class); Principal (Today, Finances, Operations, Approve, Broadcast, Directory, Academics); Dorm parent (Today, Hostel, Laundry); Janitor (Today, Facilities, Store); Librarian (Today, Library, Directory); Patron (Today, Sections, Houses, Events); HOD (Today, Academics, Exams, People, Insights). Current source: [`DEFAULT_NAV`](../../backend/apps/api/src/web/queries.ts).

These routes sit alongside shared module children and need the same checks: teacher attendance [`/app/mark`](../../frontend/apps/web/src/app/app/mark/page.tsx), class [`/app/class`](../../frontend/apps/web/src/app/app/class/page.tsx), homework [`/app/homework`](../../frontend/apps/web/src/app/app/homework/page.tsx); guardian payment [`/app/pay`](../../frontend/apps/web/src/app/app/pay/page.tsx), profile/preferences [`/app/profile`](../../frontend/apps/web/src/app/app/profile/page.tsx); approval queue [`/app/approve`](../../frontend/apps/web/src/app/app/approve/page.tsx), payment reconciliation [`/app/reconcile`](../../frontend/apps/web/src/app/app/reconcile/page.tsx), levy fees [`/app/levies`](../../frontend/apps/web/src/app/app/levies/page.tsx), fee reports [`/app/reports`](../../frontend/apps/web/src/app/app/reports/page.tsx), learner exam entries [`/app/people/exam-entries`](../../frontend/apps/web/src/app/app/people/exam-entries/page.tsx), directory [`/app/directory`](../../frontend/apps/web/src/app/app/directory/page.tsx), messages [`/app/messages`](../../frontend/apps/web/src/app/app/messages/page.tsx), and first-start/onboarding [`/app/start`](../../frontend/apps/web/src/app/app/start/page.tsx). Add actor/access, data columns, form validation, action outcome, empty/error and responsive checks to each. The current navigation also links Library under Academics even though its destination is `/app/operations/library`; document this grouping when deciding where users should find it.

### 2. Finances — `/app/money` and related finance routes

**Current surface:** manual payment entry, fee structures/extras, invoices/statements, payment confirmation/reversal, payroll, petty cash, purchases/suppliers, learner pocket accounts, rails/CSV matching, levies, and fee reports exist across pages and APIs. Payroll is also linked under People, creating duplicate discovery paths.

| Finance area | Current form/table/actions found in source | What needs to be added, fixed, or proved |
|---|---|---|
| Finance overview | Term collection KPIs, per-class collection, recent/ledger data and links to collection tasks. | Single dated active-term definition; make billed/confirmed/pending/outstanding equations consistent; identify inclusive/exclusive values and whether reversed payments are excluded; show class/stream drill-down and “as of” time; link each number to its source rows. |
| Collect Cashier / payment | Learner selection, amount, method/reference, review/save, receipt and ledger paths. | Server idempotency/lost-response recovery; explicit cash/bank/M-Pesa proof fields by method; receipt number and print/export; overpayment/part-payment handling; clear pending vs confirmed labels; safe correct/reverse flow with reason and supervisor policy; reconcile learner statement after every action. |
| Levies | Separate `/app/levies` route for fee/levy visibility and consent answers. | Make levy ownership, class/stream applicability, optional/mandatory status, consent scope and effective dates visible; show billed/paid balance against the same ledger; prevent one consent answer from authorizing unrelated fees. |
| Fee structures / extras / levies | Structure, item, optional-consent, discount and installment-plan screens/actions. | Assign by academic year + term + class + stream/level; version/effective dates; preview affected learners and totals; detect duplicate/conflicting items; edit by creating an audited revision while preserving existing invoices; define optional/consent withdrawal, scholarship/discount eligibility, sibling links, proration, and approvals. Show who changed what and when. |
| Invoices & statements | Bill learner/class, list/search/filter, add/adjust item, reminders, CSV and print actions. | Invoice number/status lifecycle; bill idempotency and duplicate preview; charge changes must create adjustment/reversal entries; guardian statement must reconcile to the same ledger; visible due date, opening balance, payments, credits, closing balance and consent; reminders need recipient preview, permission/consent, delivery status and retry. |
| Payment confirmations / Reconcile | Pending queue, matching/import actions, confirm/dismiss/reverse, search and ledger views. | Import summary and duplicate handling; preserve source filename/batch hash and row outcomes; match confidence must not auto-confirm; display amount/date/reference/learner and source evidence before approval; reason and audit on dismiss/reversal; handle failed/unknown provider callback without treating message text as proof. |
| Payroll / Payroll Dashboard | Contract/payroll records, run/reconcile/export and payslip confirmation routes; payroll is linked from People too. | Make one canonical Finance path; version contracts/effective dates, approvals, statutory deductions, calendar-month window, payslip privacy, payment-status evidence, correction/re-run controls and audit; do not compare a calendar-month payroll total to term fees without a labelled window. Confirm tax/payroll obligations with a qualified accountant. |
| Petty cash / budgets | Record/decide expenses and budget actions. | Cash account/budget period, category, payee, receipt attachment/reference, approver thresholds, running balance, reconciliation and closed-period correction; show pending vs paid vs rejected. |
| Purchases & suppliers | Supplier register/state, raise purchase, move workflow. | Requisition → approval → purchase/order → delivery → invoice/payment with quantities and status; duplicate supplier/invoice detection; partial delivery, returns, budget balance and evidence; disclose who can approve spend. |
| Learner Pocket Accounts | Pocket transaction and laundry-related views/actions. | Separate learner-held balance from school fees and petty cash; define source/ownership/reconciliation, guardian visibility, transaction limits, refunds and audit; do not make this a payment instrument without a separate decision. |
| Money Rails | CSV import, match, confirm/dismiss actions. | Document exact supported bank/M-Pesa statement formats; preview mapping, duplicate IDs, unmatched/ambiguous rows and totals; no auto-confirm; retain import evidence without logging sensitive credentials; build retryable callback reconciliation only after sandbox/live authorization and tests. |
| Fee reports | Term/class/method totals and exports. | Reconcile totals with invoices and confirmed ledger, filter by year/term/class/stream/method/status, show refunds/reversals separately, define exported columns and timestamp. |

**Finance priority:** prove fee revision + invoice + payment + correction + statement as one synthetic end-to-end sequence before adding new payment automation. The current status explicitly leaves fee allocation/reconciliation and live M-Pesa unverified. Sources: [`navModules.tsx`](../../frontend/apps/web/src/app/app/navModules.tsx), [`money`](../../frontend/apps/web/src/app/app/money), [`reconcile`](../../frontend/apps/web/src/app/app/reconcile), [`web.controller.ts`](../../backend/apps/api/src/web/web.controller.ts), [`moneyLedger.ts`](../../backend/apps/api/src/web/moneyLedger.ts).

### 3. People — learners, families, staff, admissions, and HR

| People area | Current surface and actions | Required next work |
|---|---|---|
| Admissions / inquiries | “Log an inquiry” wizard; child/parent/phone, level/curriculum interest, source, follow-up and notes; stage filters, search, export, move stage, Lost, and Enrol actions. Table shows family, stage, level, curriculum, source, follow-up, actions. | Fix the no-op “Log another” success button. Add due/overdue follow-up and owner, contact history, visit/assessment/offered decision fields, document checklist, duplicate family/learner check, source attribution, conversion preview and outcome reason. Keep admission decisions human-reviewed. Do not merge an inquiry into a learner silently. |
| Learner register / profile | Search/filter by class/stream, add/edit, view profile, CSV export/import, class move, guardian link/unlink, attendance/conduct/exams/fees sections. Add learner captures identity/class/family and health-related fields. | Convert learner CSV to stage → validate → preview → commit with all rows reconciled. Add class move history, effective dates, reason, approver; admission-number authority/format and duplicate strategy; safe archive/withdraw/transfer rather than hard delete. Separate/limit health data; review overcollection. A “360” must be a permission-filtered collection of linked records, not one role bypass. |
| Guardians & family links | Guardian list/search/filter, edit, learner-family links, relationship/primary toggles, enroll/import/export actions, guardian profile. | Use explicit match review for shared phone numbers and siblings; prevent unauthorized relinking; show relationship history, verification/source, preferred contact/language, consent scope and withdrawal; self-service edits must be proposed/reviewed for identity/link changes; define duplicate merge without losing history. |
| Staff register / team | Staff register and detail views; staff enrollment, role/designation/department editing, active state, duties, join code and module grants. | Replace shared join-code + self-selected role with one-time invitations bound to person and role, expiry, administrator approval and safe resend/revoke. Add account recovery/deactivation/session revocation, training status, appointment/subject/class assignment and change audit. Enforce last-admin/last-principal recovery. Do not conflate job title, security role, and duty. |
| HR & leave | Leave requests, approvals/rejections/cancellation/edit, entitlements/rules, staff attendance, notifications, calendar, CSV balances. | Define leave types and accrual rules by effective dates, overlapping requests, substitute coverage and school calendar; hide private reasons from unneeded roles; require decision reason; auditable corrections; distinguish attendance device punches from approved leave; review payroll impact before linking. |
| Alumni | Alumni list, mark/record status, edit/delete actions. | Model exit/transfer/completion reason, date, destination where appropriate, former guardian access cutoff, retention/export/deletion, consent for alumni contact and re-entry without overwriting old enrollment history. |
| Directory | Staff/role/contact/class lookup. | Explicit contact visibility and purpose; avoid leaking learner/family information to all employees; school-defined filters, updated timestamp, export limits and access logs. |

**Important:** the product already has direct learner create and import actions, but `PRODUCT-STATUS.md` states that learner CSV currently writes directly. The Switch Import preview flow is a distinct system and does not close that risk. Sources: [`AdmissionsClient.tsx`](../../frontend/apps/web/src/app/app/people/admissions/AdmissionsClient.tsx), [`LearnerActions.tsx`](../../frontend/apps/web/src/app/app/people/learners/LearnerActions.tsx), [`AddLearnerDialog.tsx`](../../frontend/apps/web/src/app/app/people/learners/AddLearnerDialog.tsx), [`GuardianEnrollWizard.tsx`](../../frontend/apps/web/src/app/app/people/guardians/GuardianEnrollWizard.tsx), [`StaffEnrollWizard.tsx`](../../frontend/apps/web/src/app/app/people/staff/StaffEnrollWizard.tsx), [`HrClient.tsx`](../../frontend/apps/web/src/app/app/people/hr/HrClient.tsx).

### 4. Academics and classroom

| Academic area | Current surface and actions | Required next work |
|---|---|---|
| Curriculum Setup | Curriculum packs: enable/disable, make default, create/edit/delete, attach to classes; learning-area/assessment configuration and search. | Add immutable published curriculum/scale versions, effective year, source link, data validation and migration preview. Define if custom school edits are local overlays or official pack changes. Prevent deleting a pack referenced by historic assessments; handle grade-based and stage-based SNE pathways deliberately. |
| Timetable | Week/class/teacher views, class/teacher picker, pattern create/edit/delete, auto-layout, copy week, edit/clear slot. | Prevent teacher/room/class collisions; expose unresolved constraints before auto-layout; preserve manual locks; calendar/term/holiday and partial-day support; clarify clear-slot vs delete; audit who changed a slot and publish state to affected teachers. |
| Classroom marking / assessment | Teacher marking route and exam marks/report-card generation exist; class, learning-area, assessment and scale concepts are present in source. | Build the core CBE evidence ledger: assessment task/outcome, rubric/criterion, evidence type or attachment, level/descriptor, feedback, date, teacher, save state, moderation, correction and term progression. Avoid reducing all CBE to a numeric mark. For Cambridge/IB, store their distinct objectives/criteria and assessment schemes; never translate labels as if equivalent. |
| Attendance marking | Assigned class roster, present/late/absent/excused choices, save/upsert and bounded offline queue/replay evidence. | Prove on actual Android/unstable network with retry, duplicate/replay, correction reason, late arrival, partial roster, class change and no-mark prevention; show queued vs server-confirmed clearly; avoid mass-mark/save loss; guardian alert only after consent/channel and school policy gates. |
| Attendance oversight | Date/class filters, rates/absence views, chronic absence search and CSV export. | Add complete register drill-down (who unmarked/marked, late/excused, corrected by whom), date/term context and role scoping; server-side paging; correction workflow and exported-row scope. Validate numerator/denominator and school calendar exclusions. |
| Exams, entries & report cards | Candidate entry list/filter/export/register/edit/remove, generate/approve/cancel report cards, class/learner choice and print/PDF paths. | Separate internal exam records from official exam registrations/results. Add versioned KNEC year requirements, identifier format validation, missing-prerequisite readiness, name/gender/source checks, human review, query/correction log and export. Verify formula/source per curriculum and year. Include report-card version, approved by/time, cancellation reason, family delivery status and correction/reissue path. No official portal integration claim. |
| Homework / class / learner tasks | Teacher class roster, homework create/list, guardian upcoming work, direct class/homework task links. | Add learner submission and attachment support, received timestamp, teacher feedback/marking and late status; curriculum/subject linkage; parent-safe access; clear draft/published/closed lifecycle and repeatable teacher workflow. Do not let household accounts see unrelated class data. |

**Academics priority:** one complete CBE pilot path: set up learning area → create task/rubric → capture evidence for a learner/class → correct/moderate → generate and approve a report → show or print the right guardian view. Do not start by building every curriculum pack. Sources: [`academics`](../../frontend/apps/web/src/app/app/academics), [`class`](../../frontend/apps/web/src/app/app/class), [`homework`](../../frontend/apps/web/src/app/app/homework), [`ExamsClient.tsx`](../../frontend/apps/web/src/app/app/academics/exams/ExamsClient.tsx), [`CURRICULUM-ARCHITECTURE.md`](../CURRICULUM-ARCHITECTURE.md).

### 5. Operations

| Operations desk | Current forms/tables/actions | What to add or verify |
|---|---|---|
| Sections & Patrons | Create/edit/enable/disable/delete sections, appoint patron, add/remove learners, hold sessions, tag kits; search/status filters. | Member roster history and guardian-safe display; session attendance/participation with dates; audit member removal and patron handover; distinguish delete from deactivate and protect historical points/fees. |
| Events & Calendar | Add/update/cancel events, list/calendar views, participation and fee links. | Event owner, location, date/timezone, capacity, learner list, consent/transport needs, cancellation notices, budget/fee approvals, clash checking and participation reconciliation. |
| Duty Rosters | Add/edit/remove duty slots and emit tasks to Inbox. | Shift/period scope, coverage conflicts, acknowledgement/completion, absent-cover substitution and audit; task creation must be idempotent and show recipients. |
| Facilities & Repairs | Report issue and change state/assignment actions. | Location/asset, urgency/safety hazard, reporter, owner, due date, parts/cost, before/after notes, photo privacy, escalation and close evidence; prevent “resolved” without clear completion record. |
| Transport | Routes, buses, stops, trip actions and state changes. | Driver/vehicle/route assignment, learner pickup authorization, manifest, boarding/alighting evidence, attendance and emergency contact, capacity/licence/inspection, route changes and guardian notification. No live GPS or transport safety claim without evidence. |
| Store & Kit | Item forms, stock adjustments in/out, search, low-stock/movement actions. | Receiving, supplier/source, unit/cost, stock ledger, physical count, approval for write-offs, issue/return to learner/class, batch/condition, reorder levels and valuation; reconcile stock movement to purchase/delivery. |
| Mess & Dining | Menu and headcount actions. | Meal date/menu/allergen and dietary flags scoped to kitchen staff, forecast vs actual portions, supplier/cost, eligibility/payment rule, waste and incident log; no exposure of learner health notes beyond essential kitchen instruction. |
| Security Desk / Visitors | Visitor check-in/check-out; purpose and “visiting” details. | ID check minimality, host approval, arrival/departure timestamps, badges, safeguarding escalation, child pickup authorization and retention/deletion; never expose visitor ID scans to general staff. |
| Asset Archive | Document/archive record views, issue/archive/restore controls. | Provenance, record class, retention rule, access level, version/history, checksum, legal hold and deletion approval; an “archive” must not be confused with backup. |
| Library | Catalog/title/copy/shelve/hold/issue/return/renew/condition actions. | Accession/ISBN and copy identity, borrower eligibility, due dates, renew/hold queue, lost/damaged fees, notification and stock reconciliation; verify server concurrency so a copy cannot be issued twice. |

Sources: [`operations`](../../frontend/apps/web/src/app/app/operations), [`LibraryClient.tsx`](../../frontend/apps/web/src/app/app/operations/library/LibraryClient.tsx), [`StoreClient.tsx`](../../frontend/apps/web/src/app/app/operations/store/StoreClient.tsx), [`TransportClient.tsx`](../../frontend/apps/web/src/app/app/operations/transport/TransportClient.tsx), [`VisitorDesk.tsx`](../../frontend/apps/web/src/app/app/operations/security/VisitorDesk.tsx), [`DELIVERY-PHASES.md`](../DELIVERY-PHASES.md).

### 6. Care

| Care desk | Current actions | Required improvement |
|---|---|---|
| Conduct & Welfare | Record incident/merit/demerit, filter/review, edit/delete, separate counselling/case-note paths and incidents-by-class view. | Keep conduct and counselling data scopes separate; permission checks at API/RLS and child-level tests; record incident date, location, reporter, participants, response, parent-contact decision and follow-up; retain original and append correction with reason; no public ranking/shaming or automated discipline recommendations. |
| Infirmary | Record visit/incident and retrieve learner health-related history. | Restrict nurse/authorized role; minimal emergency/visit fields, guardian contact attempts, handover, medication/allergy safety policy, consent/legal basis, timestamps and access audit; do not store broad clinical records without a health-data decision and professional review. |
| Hostel / rollcall / exeats | Dorm creation/allocation, exeat request/decision, roll-call. | Bed capacity and movement history; expected vs actual nightly presence, late/missing learner escalation, approved guardian/pickup identity, reason/time and return confirmation; offline/safety fallback. Never make a school rely solely on push notifications for safeguarding. |
| Laundry | Issue/move/handover records, learner selection and bag/tag/items. | Chain-of-custody states, receiving/return condition, date/time, accountable staff, missing/damaged item process and learner receipt; role and dorm scoping; reconcile open items. |
| Houses & co-curricular | Points award/deduct, activity fees, competitions/events. | Point rule/category/reason/approver, season/house history, correction audit, fee/consent gate, participation and safeguarding; avoid turning leaderboard into a high-stakes learner judgment. |
| Media Consent | Grant/decline consent actions and consent states. | Versioned purpose/channel/content scope, guardian/learner authority, expiry/withdrawal, evidence/time, affected media references, and operational blocks before publishing. A single “media consent” flag cannot imply permission for every purpose. |

**Care is sensitive:** permission-test each page, API, search, export, audit view and notification using synthetic records before exposing school data. Sources: [`care`](../../frontend/apps/web/src/app/app/care), [`ConductClient.tsx`](../../frontend/apps/web/src/app/app/care/conduct/ConductClient.tsx), [`InfirmaryClient.tsx`](../../frontend/apps/web/src/app/app/operations/infirmary/InfirmaryClient.tsx), [`ConsentDesk.tsx`](../../frontend/apps/web/src/app/app/operations/consent/ConsentDesk.tsx).

### 7. Inbox and communication

| Inbox area | Current actions | Required next work |
|---|---|---|
| Approvals & tasks | Create decision request/task, approve/reject with reason, open source record, mark done/drop; role-scoped queue. | Show due date, priority, owner, source, scope, status, escalation and SLA meaning; immutable request snapshot; require reason on material decisions; actor/time and change history; prevent requestor self-approval where policy requires separation; idempotent completion. |
| Broadcast | Create/publish school announcement and view activity. | Recipient preview by class/role/guardian, approval workflow, purpose/consent, channel/template/language, schedule/expiry, queued/sent/delivered/failed totals, retry/stop, cost cap and audit. No one-click bulk family send until recipient list and channel are verified. |
| Messages | Staff/guardian message lists and delivery state. | Thread/conversation model, recipient verification, reply policy, attachments safety, read/delivered signals only from real provider events, user preferences/opt-out, failure handling and school support ownership. Two-way messaging remains a separate feature. |
| Directory | Find staff/contacts and linked workflows. | Scope fields by role, protect personal phones/emails and learner data, show freshness, prevent open-ended export, and record access/export when sensitive. |

Sources: [`InboxClient.tsx`](../../frontend/apps/web/src/app/app/inbox/InboxClient.tsx), [`BroadcastForm.tsx`](../../frontend/apps/web/src/app/app/broadcast/BroadcastForm.tsx), [`messages`](../../frontend/apps/web/src/app/app/messages), [`talk worker`](../../backend/apps/api/src/talk/worker.ts).

### 8. Insights and records

| Area | Current surface | Required work |
|---|---|---|
| Insights overview | Attendance trend, collection-by-class and school summary data. | Name formulas, time windows, denominator, exclusion rules and source; provide drill-through to records; separate actual vs projected, confirmed vs pending, and empty vs zero; reconcile every chart to its operational table. |
| Compliance Center | Requirement lines/status and compliance route. | Evidence owner, source/date, renewal date, status lifecycle, missing/expired actions and reminder; avoid declaring legal compliance based on a checkbox. |
| Report Builder | Dataset picker/filters, result table, CSV export. | Define dataset dictionary, join/filter privacy, pagination, query limits, allowed columns, timezone, totals, reproducible saved report version and export audit. Deny small-cohort inference where sensitive. |
| Documents Vault | Templates, preview, issue, render/print. | Version and issuer, template permissions, mandatory field checks, frozen issued copy, correction/reissue rather than silent template mutation, expiry/retention and read/download log. Confirm exports are readable by school users. |
| Audit & Switching | Audit trail/configuration and separate staged switching import. | Search and detail view for actor, action, object, before/after, reason, timestamp; export policy; immutable event handling; import batch/row reconciliation and operator record. Do not hide failed/rejected import rows. |
| Portable records/export | Signed record format and export routes exist in code/docs. | Give permitted users/guardians a discoverable download, document signature verification/key rotation, data scope, file version and expiry; exercise export and deletion/exit request; prove restore into a separate environment. |
| AI anomaly/draft helpers | Anomaly card and report/message draft helpers are present in the codebase. | Treat as deferred/prototype until product target decisions change: document the input data, prompt/provider, retention, school control, human review and correction path; never auto-approve a payment/learner/care decision or send a generated parent message without explicit human confirmation. Do not use school/child data for model training by default. |

Sources: [`insights`](../../frontend/apps/web/src/app/app/insights), [`ReportBuilderClient.tsx`](../../frontend/apps/web/src/app/app/insights/reports/ReportBuilderClient.tsx), [`AuditTrail.tsx`](../../frontend/apps/web/src/app/app/settings/AuditTrail.tsx), [`VaultClient.tsx`](../../frontend/apps/web/src/app/app/operations/vault/VaultClient.tsx), [`RECORD-FORMAT.md`](../RECORD-FORMAT.md).

### 9. Settings, provisioning, and platform controls

| Setting/platform workflow | Current surface | Required next work |
|---|---|---|
| School profile and term calendar | School identity/configuration and term/year forms. | Validate overlapping term dates and active term; year rollover workflow that preserves history; confirm timezone/holiday/weekend configuration; display what settings affect before save. |
| Users, roles, duties, permissions | Staff register, module visibility matrix, duties, join code, user active/role editing. | Secure invites and role approval (P0 above); separate navigation visibility from API permission; explain effective access; require re-auth/review for privilege change; session revocation/recovery; prevent lockout and provide complete audit. |
| School health | Operational checks/status. | Define each check, source, timestamp, severity, owner and remediation; avoid reassuring green if dependencies are untested. Keep secret values out of UI/logs. |
| Board & BOM | Board members and meeting/minutes/decision entry. | Permission boundaries, meeting date/attendees, decision owner/deadline/status, attached evidence, immutable minutes revisions and retention. |
| Flags and integrations | Feature toggles, channel/provider configuration and tests. | Feature flags need owner, purpose, environment, default, expiry and audit. Integrations need write-only secrets, test destination/recipient, webhook authentication, retry state, cost, opt-in and revocation; do not activate live send/payment on a generic toggle alone. |
| Switching Import | Sample template, upload/map rows, commit. | Use a disposable rehearsal, structural validation, row-level preview, source→target mappings, duplicate/conflict policy, explicit school approval, idempotent commit, rollback/correction and count sign-off; no raw learner data in logs. Keep distinct from direct learner CSV. |
| Public school signup / staff registration | `/register` offers “I run a school” and “I work at a school”; school registration requires a provisioning token; staff registration joins by code and selects role. | Align copy with founder-assisted setup. Keep school self-provisioning closed until provisioner, ownership verification, secure recovery, invitation approvals, data terms, billing/support and restore gates pass. The staff-role binding must be fixed before launch. |
| Security/backup/retention | Session/token, tenant controls, export paths, retention and deployment scripts exist in parts. | Server-side revocation/recovery; exact tenant×role×route×action matrix; production TLS/secrets/monitoring/incident contact; encrypted off-site backups and isolated restore; deletion/retention runbook; support access audit; school-reviewed export. Do not equate a local dev database or a status page with production readiness. |

Sources: [`settings`](../../frontend/apps/web/src/app/app/settings), [`RegisterClient.tsx`](../../frontend/apps/web/src/app/register/RegisterClient.tsx), [`register route`](../../frontend/apps/web/src/app/api/auth/register/route.ts), [`DEVELOPMENT.md`](../DEVELOPMENT.md), [`PRODUCT-TARGET.md`](../PRODUCT-TARGET.md).

## Shared button and state inventory to build/verify

For each button in each listed page, the implementation owner should check that the control maps to one explicit intent and one real result:

| Button/action family | Required behavior and audit evidence |
|---|---|
| Create/Add/Log/Record | Validated fields; duplicate check where relevant; pending state; server result ID; success summary; actor/time/action audit; safe retry. |
| Edit/Save | Load current value; show changed fields; preserve history for fees/marks/roles/consent; explain who/when changed it; protect concurrent edits. |
| Delete/Archive/Deactivate/Withdraw | Prefer reversible status where history matters; show exact impact; require reason/confirmation; enforce server permission; write audit event; retain linked record integrity. |
| Approve/Reject/Confirm/Reverse | Show source evidence and amount/person/scope; enforce role separation; require reason for rejection/correction; immutable decision and actor/time; reflect downstream status. |
| Import/Export/Download/Print | Preview scope and data classes; count rows/records; verify permission; make result downloadable; log who exported; include source/time/version. |
| Send/Notify/Remind/Broadcast | Preview recipients, message, channel, consent/preferences and estimated cost; queue/retry; report per-recipient sent/delivered/failed only when evidence exists; stop/cancel where possible; audit. |
| Retry/Refresh/Sync | Tell user which operation is retried and whether a prior write succeeded; idempotent server handling; preserve local work; display queued vs confirmed vs rejected. |
| Filter/Search/Paginate | Keep filter state, reset page on query changes, announce result count, define complete server scope, show no-match and load-error separately. |
| Navigation/Quick action | Reachable to keyboard/touch; destination matches label; hidden only for role access; API remains independently authorized. |

The 16 Dec code/browser report is useful prior evidence but not comprehensive: it says only selected pages were clicked and most Finance/Operations/Academics actions, all non-admin views, and phone visuals were not fully exercised. The source review for this document additionally caught the no-op Admissions success button. A full control inventory still requires a recorded per-role, per-route, per-action smoke session.

## Recommended implementation order

### Gate A — before any school learner/staff records

1. Bind staff invitations to a named identity and approved role; add revoke/expiry, approval and session recovery.
2. Replace direct learner CSV writes with preview/validate/reconcile/commit; settle admission-number authority and duplicate rules.
3. Exercise the API and RLS role matrix for each offered role, route, action, export and sensitive field using synthetic data.
4. Complete production privacy/terms, data minimization, operational support, incident and backup/restore evidence with qualified review.

### Gate B — pilot core workflow completion

5. People: one safe onboarding/import path for learners, guardians, staff, class/stream and curriculum, including transfer history.
6. Academics: attendance save/retry/correction; one curriculum-specific assessment/report path; print/export that matches school expectations.
7. Finance: class/stream fee revision, billing, part-payment, confirmation, correction/reversal, receipt, statement and reconciliation.
8. Access-controlled guardian view/message only for the verified data/channel; no claims based on queued messages.
9. Complete the chosen school’s operations desks only where they block the agreed daily work.

### Gate C — release confidence

10. Run synthetic test cases plus authenticated role walkthroughs at 320px, 390px, tablet and desktop, keyboard and low-connectivity recovery.
11. Do not use real data until the written pilot terms, role/access, import reconciliation, export, restore and support acceptance gates pass. The one-term founder-assisted pilot remains the product target.

## Decisions still required before broad feature work

These are open product choices, not decisions this audit silently makes:

- First supported school segment and curriculum (recommended: one private primary/junior CBE/CBC configuration for the first pilot).
- Admission-number source and format; whether the school’s existing number is authoritative.
- Staff invite policy: named invitations, school-admin approval, or both; which roles can be self-registered.
- School/class/stream/year/term ownership and rules for promotion, transfer, withdrawal, and history.
- Fee versioning: how changes affect already issued charges; required approver and correction reason.
- Guardian communications: allowed channel, language, recipient ownership, consent/preference and cost limit.
- Which learner health/support fields are essential, who can access them, how long to retain them, and what to delete.
- Which operation desks a pilot actually needs; whether library, boarding, transport, meals, payroll and board features stay enabled.
- Export format, backup recovery target, retention window, and school exit/deletion steps.
- Whether/when Mandela may claim any official integration or curriculum approval. Until a current authorization and tested interface exist, claim none.

## Research and source links

Official and primary sources checked on 17 December 2026:

- [KICD Curriculum Designs](https://kicd.ac.ke/cbc-materials/curriculum-designs/) — regular levels, grades and learning areas.
- [KICD Senior School Designs](https://kicd.ac.ke/cbc-materials/curriculum-designs/senior-school-designs/) — grades 10–12 and three pathways.
- [KICD Special Needs Education designs](https://kicd.ac.ke/cbc-materials/curriculum-designs/sne-curriculum-designs/) — adapted grade and stage pathways.
- [KNEC 2026 KJSEA Regulations](https://www.knec.ac.ke/wp-content/uploads/2026/02/KJSEA-REGULATIONS.pdf) — purpose, pathway feedback, assessment composition, reports and queries.
- [KNEC 2026 Candidate Registration Notice](https://www.knec.ac.ke/wp-content/uploads/2026/02/REGISTRATION-OF-CANDIDATES-FOR-THE-2026-KJSEA-AND-KPLEA.pdf) — registration and SBA record checks for that examination year.
- [KNEC KPSEA/KJSEA User Guide](https://www.knec.ac.ke/wp-content/uploads/2026/02/KPSEA-KJSEA-USER-GUIDE-1.pdf) and [KNEC CBA Portal](https://cba.knec.ac.ke/) — assessment operations and learner evidence.
- [Cambridge Progression Tests](https://www.cambridgeinternational.org/support-and-training-for-schools/support-for-teachers/teaching-and-assessment/progression-tests/) and [Lower Secondary Assessment](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-lower-secondary/assessment/) — internal teacher assessment and stage progression/external options.
- [IB MYP curriculum](https://www.ibo.org/programmes/middle-years-programme/curriculum/) and [MYP assessment](https://www.ibo.org/programmes/middle-years-programme/assessment-and-exams/) — subject groups, criteria, projects, internal and optional external assessment.
- [ODPC Education Sector Guidance](https://www.odpc.go.ke/wp-content/uploads/2024/02/ODPC-Guidance-Note-for-the-Education-Sector.pdf) and [Children’s Data Guidance (2025)](https://www.odpc.go.ke/wp-content/uploads/2025/11/ODPC-%E2%80%93-Guidance-Note-for-Processing-Childrens-Data.pdf) — child-data minimization, purpose, access control and safeguards. This audit is not legal advice.
- [Ministry of Education NEMIS overview](https://www.education.go.ke/nemis) — official school/learner information-system context. No Mandela integration or data exchange is implied.
