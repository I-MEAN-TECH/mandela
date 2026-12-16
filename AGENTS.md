# AGENTS.md — Mandela contributor and AI rules

Read this file first. Then read [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) for setup, structure, and the three-branch workflow.

## Product authority and scope (read before a plan)

Use these sources in this order:

1. The user's current instructions and this file.
2. `docs/PRODUCT-TARGET.md` — target school, product promise, pilot model, and explicit deferrals.
3. `docs/DELIVERY-PHASES.md` — **the only active delivery queue**.
4. `docs/PRODUCT-STATUS.md` — current capability and verification evidence.
5. Technical references only within their scope: `docs/ARCHITECTURE-MAP.md`, `docs/MODULES.md`, `docs/SIMPLICITY.md`, `docs/FORM-NAV-STANDARDS.md`, `docs/CURRICULUM-ARCHITECTURE.md`, `docs/OFFLINE-CONSTRAINTS.md`, `docs/RECORD-FORMAT.md`, `docs/PILOT-ACCEPTANCE-CHECKLIST.md`.

Retired roadmaps, old planning folders, design mockups, and old checklists are removed from this repository. Do not recreate them or revive their scope. When documents conflict, the product target and active queue win for intent and sequencing; current code and fresh verification win for implementation status.

## Repository layout

- `backend/` — NestJS API, SQL migrations, and backend scripts. All server, database, and schema work goes here.
- `frontend/` — Next.js apps, the `@mandela/ui` design system, and frontend scripts. All screens, components, styles, and client tools go here.
- `docs/` — product authority, technical references, and the development guide.
- Root — workspace config and top-level project files only (`package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `.gitignore`, `README.md`, `AGENTS.md`).

Do not add app code, mockups, templates, scripts, screenshots, or design assets at the root or in new top-level folders. A backend change goes in `backend/`. A frontend change goes in `frontend/`.

## Team workflow: Lewis, Alex, prod, main

The team works on branches in this one repository:

- `lewis` — Lewis's working branch.
- `alex` — Alex's working branch (Alex creates it).
- `prod` — integration branch where both working branches are merged and tested.

`main` is the stable branch. After work on `prod` is merged, tested, and confirmed to run, move that result to `main`. Then sync `lewis` and `alex` from `main` before starting new work.

Rules:

- Do not treat untested work from a working branch as `main`.
- Do not force-push or rewrite `main` history.
- Keep completed work small and explained. Say which files changed, what was checked, and what is still unverified.
- Report blocker issues plainly.

## AI work contract

- One AI model handles a task. Work serially. Do not dispatch the repository task to other models or agents.
- Before implementation, read the authority documents above. Every code change must first be a specific line in `docs/DELIVERY-PHASES.md` with the user or problem, expected outcome, acceptance evidence, and scope tradeoff. Add the line first, then work.
- Work only on the active phase and its gate. Do not skip a failed gate or broaden the pilot.
- Treat code existence as "implemented", not "verified". A migration, endpoint, test fixture, old note, or local mock is not production behavior. Record the exact commit, command or user flow, environment, date, result, and limitation in `docs/PRODUCT-STATUS.md` before claiming a gate passed.
- Never load real learner data until the relevant phase gates allow it. Use synthetic records only. Minimize children's data, follow least privilege, and keep audit evidence.
- Do not create or automate decisions about a learner, parent, payment, staff member, or school without an explicit product decision, safe human review, and a queued acceptance gate.
- Public copy must match `docs/PRODUCT-STATUS.md`. Do not publish placeholders or unverified features as available.
- Keep unrelated dirty and untracked files untouched. Report existing user changes separately from yours.

## UI rules

- **The theme never changes.** Use only existing `@mandela/ui` tokens and components. Do not add raw hex colors, gradients, or a second visual style. Run `pnpm check:theme` before you say UI work is done.
- Raw hex colors belong only in `frontend/packages/ui/tokens.css` or the allowlist in `frontend/scripts/check-theme-colors.mjs`.
- Every learner picker must filter by class and stream. Every staff picker must filter by role and department. Use the shared components (`FilteredLearnerSelect` and the shared staff picker) instead of plain dropdowns.
- Responsive web work must provide a desktop workbench and a touch-first phone layout. Keep all navigation reachable at narrow widths, keep important controls at least 48px high, respect safe areas, and never rely on hover. Do not claim native-app behavior.
- Keep server-side API calls and business rules in the NestJS API. The Next.js app calls the API; it does not own the database.

## Backend and data rules

- The tenant boundary is enforced at every layer: trusted host/session context in the API, plus PostgreSQL row-level security (RLS).
- Learner information is sensitive. Use synthetic records only in development, tests, plans, and logs.
- Money is stored as integer cents. Preserve confirmation states, allocation, reconciliation, idempotency, and audit history.
- Important writes must be attributable. Follow existing transaction and audit patterns.
- Migrations are shared state. School migrations live in `backend/db/school/` with ordered numeric filenames. Never edit an applied migration. Add a new forward-only numbered file and review its RLS policies.
- Do not use live payment, messaging, or other providers unless the active queue and gates allow it.

## Everyday commands

```bash
pnpm check:theme                                  # color and token check
pnpm --filter @mandela/api typecheck              # backend typecheck
pnpm --filter @mandela/web typecheck              # frontend typecheck
pnpm --filter @mandela/web build                  # frontend production build
pnpm --filter @mandela/api test:rls               # RLS checks (needs local database)
```

See `docs/DEVELOPMENT.md` for local setup, demo credentials, ports, and database details.
