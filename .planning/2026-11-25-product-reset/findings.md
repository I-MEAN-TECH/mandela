# Findings — Mandela product reset (2026-11-25)

## Decisions to encode
- Initial customer target is an owner-led Kenyan private primary/junior school with roughly 100–500 learners, limited IT capacity, and spreadsheet/book/WhatsApp workflows. Treat this as a pilot hypothesis to validate, not established market truth.
- Product promise should center on trustworthy learner, attendance, and fee records plus fast, role-specific daily tasks; “all-in-one” alone is not differentiation.
- Initial sales/onboarding should be assisted pilot setup, with a self-serve request/provisioning path only after production readiness. Avoid requiring a consultation as permanent gate; avoid unattended production signup before safety and migration gates.
- End of November 2026 is scope lock and readiness planning. December is field testing and correction. January 2027 is conditional pilot installation, not a guaranteed general release.
- Defer native app, exhaustive role/module expansion, AI features, group-owner dashboard, advanced analytics, and deep custom integrations until pilot evidence.

## Repository facts observed
- API typecheck passed during prior review; web/theme checks had not completed due package-manager network fetch at that time. Do not extrapolate.
- README advertises broad completion and references market research in thread history.
- `docs/MODULES.md` says CBC capture, some imports, etc. are incomplete; `docs/SYSTEM-OVERVIEW.md`, `docs/PLATFORM-PLAN.md`, and `docs/ADMIN-BLUEPRINT.md` contain broader or aspirational claims.
- `docs/DEV-PHASES.md` only queues platform track, `docs/BUILD-PHASES.md` and `docs/ADMIN-BLUEPRINT.md` overlap feature planning.
- Provisioner marks Caddy/PowerSync/credential/paybill/template setup steps as no-ops.
- Demo DB is documented as tiny (3 staff, 6 learners, 1 class, 5 guardians) and some docs claim richer seed state. Must separate code-path availability from production proof.
- Marketing page advertises pricing/features; contact page has placeholder phone values. These are launch blockers for credible public acquisition.
- The app has CSV learner and switching-import routes in code, even though `MODULES.md` says bulk learner/guardian CSV import is pending. Status needs code-path verification and real-data migration test before it can be claimed.
- Auth in repo has password hashing and signed tenant-bound sessions; prior security notes say sessions not revocable and production OTP workflow incomplete. Re-audit current exact state before making claims.

## Market / compliance evidence
- Current Kenyan vendors publicly promote low monthly per-learner pricing, trials/self-serve, M-Pesa, CBC, parent portals, and setup help; table stakes are not a moat. Sources reviewed: Eduzaas, Schoolplex, My Shule pricing/pages.
- ODPC education guidance treats the school as controller and vendor as processor and calls for a written contract, security measures, breach response, deletion/return, and audit terms.
- ODPC Children's Data guidance emphasizes a lawful basis, guardian consent considerations, purpose limitation, minimization, accuracy, deletion, and safeguards.
- ODPC FAQ says provision of education is among categories not exempt from mandatory registration. Obtain Kenya-specific professional advice and verify current requirements.

## Existing user-owned state
- Preserve modified `mandela.txt` and untracked `.planning/2026-09-29-system-audit/counter-icons.png`, `dashboard-preview.png`.

## Sources
- Public pricing: https://eduzaas.com/en-ke/pricing ; https://www.schoolplex.co.ke/pricing ; https://myshule.co.ke/pricing
- ODPC education: https://www.odpc.go.ke/wp-content/uploads/2024/02/ODPC-Guidance-Note-for-the-Education-Sector.pdf
- ODPC children: https://www.odpc.go.ke/wp-content/uploads/2025/11/ODPC-%E2%80%93-Guidance-Note-for-Processing-Childrens-Data.pdf
- ODPC FAQ: https://odpc.go.ke/faqs/
