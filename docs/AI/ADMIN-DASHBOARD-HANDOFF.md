# Admin dashboard work guide

**Updated:** 2 December 2026
**Repository:** `https://github.com/I-MEAN-TECH/mandela`  
**Work model:** one AI model, serial execution on `main`

This guide records the Admin redesign scope and acceptance constraints. `docs/DELIVERY-PHASES.md` remains authoritative for what is active. This file does not create separate assignments or authorize work outside the queue.

## Read before work

1. `AGENTS.md`
2. `docs/AI/README.md`
3. `docs/PRODUCT-TARGET.md`, `docs/DELIVERY-PHASES.md`, and `docs/PRODUCT-STATUS.md`
4. `docs/SIMPLICITY.md`, `docs/FORM-NAV-STANDARDS.md`, and relevant module references

Phase 0/1 readiness gates remain open unless separately verified. Admin or Finance implementation does not pass them.

## Admin product target

The Admin dashboard is for a school owner or administrator who needs to understand the school's current state and complete common work without navigating a maze. Keep it calm, direct, and compact. Every number names its period and source; unavailable data is explicit. Prioritize decisions and actions over KPI walls, decorative cards, and duplicate shortcuts.

Use the existing Mandela brand, shared tokens, and reusable `@mandela/ui` components. Keep controls consistent across cards, buttons, forms, tables, statuses, spacing, and headings. Use shared `Button` and `buttonClassName`; web action links should use `frontend/apps/web/src/components/ButtonLink.tsx`.

Laptop is an office workbench. Phone is touch-first responsive web with safe-area clearance, no horizontal overflow, and 48px minimum controls. Preserve keyboard access, visible focus, contrast, accessible names, and loading/empty/error/success states. The authenticated shell owns the page-level `h1`; screen headings start at `h2`.

For each scoped module, inspect the current UI, route authorization, API, query/data sources, and tests before redesigning. Fix the user's task end-to-end rather than only restyling it. Preserve role limits, audit behavior, and existing money semantics. Do not invent policy, permissions, schema, or provider behavior.

## Serial execution order

1. Complete the active Admin dashboard work in `docs/DELIVERY-PHASES.md`, including the shared shell, People/Directory, Academics/Operations, and Inbox approval/task flows as queued.
2. Review and verify that work on the resulting `main` commit.
3. Only then proceed to the Finance queue item in `docs/DELIVERY-PHASES.md`.

Use one checkout and one model. Do not divide screens or shared API work among different models/agents, create per-task branches, or run concurrent worktrees. Follow repository branch protections; do not bypass them. Existing branch refs may contain unique work and must remain inactive until safely reconciled.

## Acceptance evidence

- Review frontend and backend behavior together; state any backend omission explicitly.
- Preserve tenant scoping, authorization, RLS, auditability, validation, idempotency, and exact money handling.
- Use synthetic data only. Do not use live providers, real school data, deployment, or production actions unless separately authorized by the active queue and gates.
- Run focused unit/API tests, relevant typecheck/build, theme checks, and browser checks for the changed scope. Record command, commit, environment, and result.
- For UI changes, inspect 320px, 390px, tablet, and 1440px widths; verify no overflow, keyboard operation, focus, loading/empty/error states, and tap-target size.
- Add regression coverage for fixed defects. For access/data changes include allowed and denied roles and tenant boundaries.
- Update `PRODUCT-STATUS.md` only for capabilities verified on the resulting commit. Do not claim a product gate passed from this work alone.

At handoff, report the queue item, commit, files changed, API/migration impact, exact checks and results, known gaps, and whether real data or a live provider was used.
