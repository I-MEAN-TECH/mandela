# Mandela Product Target

> **Authority:** This is the product and customer target. `docs/DELIVERY-PHASES.md` is the only delivery queue. `docs/PRODUCT-STATUS.md` is the only place to make current readiness claims. Older strategy, module, and platform documents are supporting context, not authority.
>
> **Decision date:** 27 November 2026 · **Review:** after the first two pilots or by 31 March 2027, whichever comes first.

## 1. The job Mandela exists to do

Help a school keep one dependable record of its learners, attendance, and fees, then make the next task clear to the staff member responsible. Parents should receive understandable, accurate information from the same underlying record.

**Working promise:**

> Mandela helps a school keep learner, attendance, and fee records people can trust, and makes everyday school work easier to complete.

This is a product hypothesis. Do not present it as proven until pilot schools and their staff confirm the value in normal use.

## 2. First customer hypothesis

Start with **owner-led Kenyan private primary and junior schools** that:

- have one campus and roughly 100–500 learners (a starting range to validate, not a hard market boundary);
- currently use books, spreadsheets, WhatsApp, or a system their staff do not trust;
- have an owner/director or head who can decide, a bursar or administrator who manages fees, and teachers who will use attendance;
- can nominate one person to work with Mandela during setup and testing.

Do not optimize the first release for public-sector procurement, large school groups, universities, boarding-heavy institutions, or every Kenyan curriculum. Support the curriculum and workflows the pilot school actually needs; keep other configuration where it already works, but do not expand it without evidence.

Validate the customer hypothesis through direct conversations before committing to long-term product-market claims. The owner has clarified that this discovery happens **after the agreed pilot-ready system is built**; a school is not an implementation resource or a prerequisite to finishing the Phase 0/1 repository scope. Repository research and competitor pages do not substitute for school interviews.

## 3. The initial reason to choose Mandela

The difference must be experienced, not asserted:

1. **One ledger people can reconcile.** Bursar and parent views agree; corrections and confirmations are traceable.
2. **Fast role-specific work.** A teacher can mark attendance; a bursar can record and explain a payment; a school lead can see what needs attention without learning a maze of modules.
3. **A supported move from existing records.** The school gets a safe import, checks the result, and knows what did not import.
4. **The school remains in control.** Clear access boundaries, a written data-processing relationship, backups, and a usable export are part of the product.

These are intended advantages, not verified competitive claims. Do not say competitors lack a feature or that Mandela improves collections until current, comparable evidence supports the statement.

## 4. First pilot workflow

The first pilot succeeds only if a real school can complete this chain:

1. Create its school space and assign the school lead.
2. Set up academic year, term, classes, and fee rules needed for the pilot.
3. Import or enter learners, guardians, and staff, review errors, and reconcile source counts.
4. Have a teacher mark a real class attendance register on a common Android phone.
5. Have the bursar record, confirm, correct, and explain a payment; produce a receipt or statement the school accepts.
6. Give the parent an accurate view or message using a channel that has been verified live.
7. Export the school data and restore a backup in a separate test environment.

Additional modules are in scope only if the named pilot school needs them to complete this chain or a legal/safety requirement demands them.

## 5. Product principles

- Keep the existing ink-and-paper theme and `@mandela/ui` contract. Do not redesign the visual system as part of this reset.
- Use one shared school dashboard shell and one predictable module order across staff roles: Overview, Finances, People, Academics, Operations, Care, Inbox, Insights, and Settings. Do not build a separate dashboard layout for every role. The Admin account can reach the complete module set; role permissions still control which data and actions each staff member may use. A shared menu does not grant access to learner, finance, care, HR, or school-configuration data. Parent accounts keep their parent-safe view. Put Settings last and Log out after the module list.
- Make the same web product adapt to its setting: on laptop/desktop, a persistent role sidebar and broad work area should feel like a school office workbench; on phones, use app-like top chrome and bottom navigation, one-column task flows, safe-area spacing, and touch targets of at least 48px. Keep actions available without hover or precision pointing. This is responsive web, not a commitment to native mobile apps.
- Redesign existing screens around a named role, task, and data decision. For each screen, define what its cards, totals, charts, and actions mean before building them. Use a chart only when a user needs to compare or follow change; do not add one to fill space. Work screen-by-screen from pilot tasks, and replace an existing interface when it is confusing, while preserving business logic only after it is verified. Do not attempt a single from-scratch rewrite of every module.
- Prefer clear, manual-first workflows with safe reconciliation. Never make a school depend on an integration that has not been proven at that school.
- Never silently drop, merge, or rewrite learner or money data. Preview imports, report rejected rows, and preserve an audit trail.
- Children’s information is sensitive. Collect only what the workflow needs, enforce least privilege in the database and API, document controller/processor responsibilities, and verify retention, export, and deletion behavior.
- Parents should not need a native app to receive essential information. A reliable, low-data web experience and a verified school communication channel are enough for the pilot.
- Build for ordinary phones and unstable school connectivity. Do not claim offline support beyond the specific operations verified in the current product.

## 6. Sales and onboarding model

### Pilot stage: assisted onboarding

Build and verify the agreed pilot scope before approaching schools for live use. Then offer the first school a **founder-assisted, one-term evaluation at no charge**: demonstrate the finished system, provision the school space, agree and reconcile the import format, train staff, and support their normal work through the term. The school is a validation partner after readiness, not a substitute for completing core functionality or safety work. At term end, review agreed acceptance evidence with the school; any paid second term requires explicit school acceptance and written price/terms. A school subdomain is the default. Custom domains and bespoke setup are later options, not a pilot dependency.

This is a learning and trust choice, not a permanent consultation requirement. The goal is to discover setup failures while the cohort is small and make the repeatable path self-serve over time.

### Self-serve gate

Do not offer unattended signup with real learner data until all of these are demonstrated:

- a new school can provision without an operator editing its database or infrastructure by hand;
- an owner can complete secure sign-in and recover account access;
- onboarding previews and validates imports and reports a complete reconciliation;
- role access, tenant isolation, backup restore, and full export have current passing evidence;
- billing, trial terms, support contact, privacy terms, and school data-processing terms are real and usable;
- at least three different schools have completed setup through the same documented path, with support time low enough to sustain.

These are gates, not a promise that the self-serve product will be ready on a date.

## 7. Pricing and public claims

The current website's per-learner plans and amounts are **unvalidated hypotheses**, not approved market pricing. Kenyan providers publicly advertise varied price points, free trials, setup support, and similar feature sets; price pages alone do not establish willingness to pay or delivery cost. Compare total cost, setup help, data migration, and support—not just a monthly headline.

Before publishing a firm offer, interview pilot buyers, calculate hosting/messaging/support costs, choose the billing unit and payment cadence, and write down what happens when a school joins mid-term, pauses, or leaves. A pilot offer may be discounted, but must state duration, included support, and what happens after the pilot.

Public copy must describe only features currently verified in `docs/PRODUCT-STATUS.md`. Remove placeholder contact details and unverified claims before public acquisition.

## 8. Explicitly defer

Until pilot evidence changes the priority, do not add:

- native Expo or Tauri apps;
- more role enums, specialist dashboards, or module families;
- AI recommendations or automated decisions about children, money, staffing, or parent messages;
- advanced analytics, a multi-school group console, or bespoke per-school development;
- payment initiation or automated messaging that has not been fully exercised with live credentials and failure handling.

Existing code may remain. “Defer” means no new build, launch promise, or expansion without an explicit queued decision.

## 9. Success measures for the first pilots

Record a baseline and the result for each school. Do not invent results or generalize from one school.

- **Data migration:** every source row is accounted for as imported, rejected with a reason, intentionally excluded, or duplicate resolved; zero silent loss and zero unexplained duplicate learners.
- **Fee correctness:** agreed test cases for bill, part-payment, confirmation, correction, and statement reconcile to the school’s approved expected values; no unexplained mismatch.
- **Teacher usability:** at least three teachers complete attendance on their own phones without a developer taking over; record time, failed steps, and help required.
- **Bursar usability:** the bursar completes the payment and statement workflow independently and can explain corrections and pending payments.
- **Parent trust:** a small, consented parent group confirms the balance and message are understandable and correct.
- **Operations:** a backup is restored successfully and an export is delivered and checked before the school relies on the service.
- **Support burden:** record founder/operator hours for setup, training, and support; use the data to decide whether self-serve is economically realistic.

Pilot acceptance thresholds and school-specific workflows are written into the pilot checklist before real data is loaded. Passing one school does not prove general readiness. Free evaluation means no service fee for the agreed first term; it does not waive privacy, security, data-processing, backup, or support obligations. Do not promise a paid second term before the school accepts the outcome and approves written terms.

## 10. Research basis and limits

Current public competitor examples include [Eduzaas pricing](https://eduzaas.com/en-ke/pricing), [Schoolplex pricing](https://www.schoolplex.co.ke/pricing), and [My Shule pricing](https://myshule.co.ke/pricing). They show that broad feature coverage, online trials, and guided onboarding are already market claims; their pages do not prove adoption, product quality, or customer satisfaction.

Privacy planning must be checked against current ODPC material and professional advice. Relevant primary sources include the [ODPC education-sector guidance](https://www.odpc.go.ke/wp-content/uploads/2024/02/ODPC-Guidance-Note-for-the-Education-Sector.pdf), [children’s-data guidance](https://www.odpc.go.ke/wp-content/uploads/2025/11/ODPC-%E2%80%93-Guidance-Note-for-Processing-Childrens-Data.pdf), and [ODPC FAQs](https://odpc.go.ke/faqs/). This document is product planning, not legal advice.
