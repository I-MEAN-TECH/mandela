# Mandela AI contributor entrypoint

This file is the starting point for Codex, Freebuf, Antigravity, and other AI contributors. The current owner-directed work order is [`ADMIN-DASHBOARD-HANDOFF.md`](./ADMIN-DASHBOARD-HANDOFF.md). Read it before choosing a task.

## Authority

Follow `AGENTS.md` and the user's current instruction first. The current task is the Admin dashboard redesign, covering frontend and backend. The Admin work order supersedes older Phase 0/1 parallel-lane assignments for contributor scope; those gate records remain historical status and must not be reported as passed by this redesign.

Read `docs/PRODUCT-TARGET.md`, `docs/DELIVERY-PHASES.md`, `docs/PRODUCT-STATUS.md`, and relevant technical/design references before implementation. The Admin dashboard task is now explicitly queued in `DELIVERY-PHASES.md`.

## Non-negotiable engineering rules

- One AI, one isolated GitHub branch and checkout, one named lane. Never edit the same checkout concurrently.
- Agents push small verified commits only to their assigned branch. Do not push directly to `main`; the integration owner reviews and integrates, then pushes the combined result to `main`.
- Each lane includes its relevant frontend and backend work. Keep shared contracts, migrations, API controller/query wiring, and shared UI primitives with the integration owner unless the handoff explicitly assigns them.
- Keep tenant resolution, API authorization, PostgreSQL RLS, auditability, exact money handling, and synthetic-only test data intact.
- Use current `@mandela/ui` tokens and components. Desktop is an office workbench; phone is touch-first responsive web. Preserve all destinations and minimum 48px targets.
- Report blockers, dependencies, data/API/migration impact, and evidence. Do not claim completion from code presence alone.

See [`ADMIN-DASHBOARD-HANDOFF.md`](./ADMIN-DASHBOARD-HANDOFF.md) for lanes, branches, acceptance, integration order, and the copyable handoff.
