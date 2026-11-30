# Pilot build loop plan

## Objective
Complete as much code and local verification as possible inside the active delivery phases, without claiming external school or production gates.

## Loop
- [x] Load current product target, queue, status, guardrails, and relevant implementation skills.
- [x] Close touch-target issue found during verification.
- [ ] Complete current Phase 0 UI slices and run the most useful safe local/browser checks.
- [ ] Audit public claims and correct unsupported product copy where the queue allows.
- [ ] Audit Phase 1 security and operations code; fix only bounded, documented defects with safe local verification.
- [ ] Record blockers needing school decisions, qualified legal review, credentials, or isolated production operations.
- [ ] Re-run exact checks, update status, and report complete scope plus remaining external gates.

## Constraints
- No real learner records, production database, external messages, deployment, or irreversible action.
- RLS script currently hard-codes `mandela_demo`, writes persistent fixtures, and lacks cleanup; do not run until it is made safe or a disposable database is proven.
- Product phase gates cannot be bypassed by coding progress.
