# School pilot acceptance checklist

> **Template only.** This document is not a school agreement, privacy notice, data-processing agreement, security approval, or permission to load learner records. Complete it with the named school and Mandela owner. Do not put learner names, phone numbers, admission numbers, credentials, or other personal data in this planning copy.
>
> **Precondition:** Phase 0 agreement and Phase 1 trust, access, privacy, production, and restore gates must pass before real learner data is loaded. Until then, use synthetic data in an isolated environment.

## 1. Pilot decision and ownership

- School name: ______________________________________________
- School decision-maker and role: _____________________________
- Day-to-day school contact and role: _________________________
- Mandela support owner: _____________________________________
- Decision date: __________________  Review date: ______________
- Pilot start/end dates: ______________________________________
- School explicitly agreed to this bounded pilot: [ ] Yes  [ ] No
- School approval evidence and location: _______________________
- If any item is undecided, owner and due date: _________________

## 2. School context (no learner-level data)

- Curriculum and grades in scope: ______________________________
- Campus count in scope: ______________________________________
- Approximate learner count: __________________________________
- Current process/tools: ______________________________________
- Staff devices and browsers: __________________________________
- Typical connectivity and known outages: _______________________
- Source records and agreed import format: _____________________
- Parent communication channel considered: ____________________
- Parent consent/recipient approval owner: _____________________

## 3. Bounded workflows

For each workflow, agree who performs it, what result is expected, and what evidence demonstrates acceptance. Remove workflows the school does not need. Do not imply an unverified feature is available.

| Workflow | School role | Expected result and acceptance threshold | Evidence / outcome |
|---|---|---|---|
| School setup: year, term, classes | | | |
| Learner/staff migration and reconciliation | | | |
| Teacher marks and corrects attendance | | | |
| Bursar records and confirms a payment | | | |
| Bursar explains a correction and checks statement | | | |
| School lead reviews agreed exceptions | | | |
| Parent view or message, only if verified and approved | | | |
| School export and exit/deletion request | | | |

## 4. Data migration sign-off

Complete with synthetic/sample data before the Phase 2 school-data migration. For the real migration, keep row-level data in the approved restricted operational environment, not in this checklist.

- Source count agreed by school: _______________________________
- Expected imported count: ____________________________________
- Expected rejected/excluded/duplicate counts and reasons: ______
- Reconciliation method and responsible school reviewer: ________
- Opening fee balances in scope and school-approved source: ______
- Correction, retry, and rollback procedure reviewed: [ ] Yes [ ] No
- No unapproved parent messages sent during migration: [ ] Confirmed
- School reconciliation sign-off date/reference: _________________

## 5. User workflow acceptance

Record results per role and device. “Passed” requires the user to complete the task without a developer taking over. Note support and failures; do not hide them.

| Role / task | Device and viewport | Completed without takeover? | Time / help needed | Defect or follow-up |
|---|---|---|---|---|
| Teacher: mark and correct attendance | | | | |
| Bursar: record payment and verify ledger | | | | |
| School lead: review agreed work | | | | |
| Parent: verify approved view/message (if in scope) | | | | |

Fee examples agreed with the bursar (amounts and expected result, no real account numbers):

| Case | Expected result | Observed result | Reconciled? |
|---|---|---|---|
| Full payment | | | |
| Part payment | | | |
| Correction/reversal | | | |
| Statement/receipt | | | |

## 6. Safety and operations prerequisites

Do not check these based on documentation alone. Link current evidence for the school environment.

- [ ] Phase 1 security checks passed for the exact release and pilot roles.
- [ ] School and Mandela privacy/data-processing terms reviewed and signed as required.
- [ ] Qualified Kenya privacy/legal advice has determined applicable ODPC steps.
- [ ] Production TLS, secrets, least-privilege operator access, and monitoring verified.
- [ ] Encrypted off-host backup is running and a separate-environment restore passed.
- [ ] Export, correction, retention, deletion, and incident escalation paths are usable.
- [ ] Production login/recovery works; no demo account, simulated provider, or dev secret is exposed.
- [ ] Support contact, support hours, escalation owner, and rollback/deactivation are agreed.
- Evidence references and limitations: _________________________

## 7. Acceptance decision

- Blocking issues: ____________________________________________
- Accepted limitations and owner: ______________________________
- School decision: [ ] Accept bounded pilot  [ ] Continue testing  [ ] Do not proceed
- School approver, role, date: __________________________________
- Mandela approver, role, date: _________________________________
- Next review/decision date: ____________________________________

No signature here substitutes for legal terms, required privacy steps, or any phase gate. If evidence is missing or a high-severity issue remains, do not load real learner data or call the pilot accepted.
