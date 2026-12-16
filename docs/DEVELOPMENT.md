# Mandela development guide

This guide explains how the code is organized, how to run it on your machine, and how Lewis, Alex, and the shared `prod` branch work together.

## 1. Team workflow and branches

We use branches in this one repository (`I-MEAN-TECH/mandela`):

| Branch | Who uses it | Purpose |
|---|---|---|
| `lewis` | Lewis | Lewis's working branch |
| `alex` | Alex | Alex's working branch (Alex creates it) |
| `prod` | Shared | Merge both working branches here. Resolve conflicts and test everything here. |
| `main` | Shared stable line | Receives the tested result from `prod`. Both developers sync their working branches from `main`. |

Daily flow:

1. Sync your working branch from `main`.
2. Do your work on your own branch (`lewis` or `alex`). Keep backend changes in `backend/` and frontend changes in `frontend/`.
3. Push your work to your branch and tell the other developer.
4. Merge both working branches into `prod`. Resolve conflicts in `prod`.
5. Run the checks and test the app on `prod`.
6. When `prod` is green, update `main` from `prod`.
7. Sync `lewis` and `alex` from `main` before the next task.

Rules:

- Do not do feature work directly on `main`.
- Do not force-push `main`.
- Keep each task small and add a line for it in `docs/DELIVERY-PHASES.md` before coding.
- Report what you changed, what you checked, and what is still unverified.

## 2. Repository structure

```
mandela/
├─ backend/
│  ├─ apps/api/
│  │  ├─ src/
│  │  │  ├─ main.ts                  # API entry point (port 4000)
│  │  │  ├─ app.module.ts
│  │  │  ├─ config.ts                # environment configuration
│  │  │  ├─ db/pool.ts               # control and school database pools
│  │  │  ├─ embedded-postgres.ts     # local dev database
│  │  │  ├─ web/
│  │  │  │  ├─ web.controller.ts     # HTTP routes, validation, role checks
│  │  │  │  ├─ queries.ts            # main data and business queries
│  │  │  │  └─ ...                   # access helpers, ledger, pulse, workers
│  │  │  ├─ money/                   # money integrity helpers
│  │  │  ├─ records/                 # portable signed records
│  │  │  ├─ talk/                    # messaging outbox and providers
│  │  │  ├─ provisioner/             # school provisioning and migrator
│  │  │  └─ scripts/                 # seed, provision, migration, tests
│  │  ├─ package.json
│  │  └─ tsconfig.json
│  ├─ db/
│  │  ├─ school/                     # numbered per-school migrations (001 … 072)
│  │  ├─ control/                    # control-plane schema (school registry)
│  │  ├─ cluster/                    # database roles
│  │  └─ powersync/                  # offline sync rules
│  ├─ docs/PROVISIONER.md
│  ├─ scripts/                       # backup-school.sh, verify-record.mjs
│  ├─ docker-compose.yml             # optional local Postgres/Redis/MinIO
│  └─ .env.example
├─ frontend/
│  ├─ apps/web/                      # school web app (Next.js App Router, port 3000)
│  │  └─ src/
│  │     ├─ app/                     # routes: login, /app/..., /print/..., /api/...
│  │     ├─ components/              # shared app components
│  │     └─ lib/                     # api.ts (types + server actions), helpers
│  ├─ apps/site/                     # public marketing site (Next.js, port 3100)
│  ├─ packages/ui/                   # @mandela/ui: tokens.css, components, theme
│  ├─ scripts/                       # check-theme-colors.mjs, trace-logo.mjs, logo-traced.json
│  ├─ securityHeaders.ts             # shared Next.js security headers
│  └─ securityHeaders.test.ts
├─ docs/                             # authority docs, technical refs, this guide
├─ AGENTS.md                         # rules for contributors and AI
├─ README.md
├─ package.json                      # workspace scripts
├─ pnpm-workspace.yaml
├─ turbo.json
└─ tsconfig.base.json
```

### Backend in brief

- The API is NestJS. `backend/apps/api/src/web/web.controller.ts` declares routes under `/web/...`.
- Business rules and authorization live in the API and database, not in the browser.
- Each school has its own database. Row-level security (RLS) is enforced inside each school database.
- School schema changes go in `backend/db/school/` as the next numbered file (for example `073_example.sql`). Read the migrator and migration list first. Never edit an applied migration.
- API scripts include `bootstrap-cluster`, `apply-migrations`, `provision-school`, `seed-demo`, `seed-branding`, and test scripts such as `test-rls.ts` and `test-security.ts`. See `backend/apps/api/package.json`.

### Frontend in brief

- `frontend/apps/web` is the school app. Staff pages live under `src/app/app/...`, for example `/app/operations/library`.
- `frontend/apps/web/src/lib/api.ts` holds shared types and server-side calls to the API.
- `frontend/apps/site` is the public website.
- `frontend/packages/ui` is the shared design system. The theme files are the single source of visual truth.
- The theme never changes. Use `@mandela/ui` tokens and components only. Run `pnpm check:theme` to catch raw hex colors.

## 3. Local setup

Requirements: Node 20 or newer and pnpm 10.30.1 (the version is pinned in `package.json`).

```bash
pnpm install
pnpm bootstrap:db        # starts embedded Postgres and sets up the control database
pnpm provision:school    # creates, migrates, and seeds the demo school
pnpm seed:demo           # staff, learners, fees, payments, attendance, and other demo data
```

Start the API:

```bash
cd backend/apps/api && npx tsx watch src/main.ts
```

The API starts on `http://localhost:4000`. Health check: `curl http://localhost:4000/web/whoami`.

Start the web app in a second terminal:

```bash
pnpm --filter @mandela/web dev
```

Open `http://localhost:3000/login`.

### Dev server and cache notes

- Use `pnpm --filter @mandela/web dev` (Turbopack). Do not run a separate `next dev` command; an old webpack dev server on port 3000 causes very slow pages.
- Stop the dev server before `pnpm --filter @mandela/web build`. A build overwrites `.next` while the dev server is running, and the next dev session serves stale or broken chunks.
- If port 3000 is still in use, find and stop the stale process (Git Bash: `netstat -ano | grep :3000`, then `taskkill //PID <pid> //F`).
- If pages are still slow or the cache looks broken, stop the dev server, delete `frontend/apps/web/.next` (`rm -rf frontend/apps/web/.next`), and start `pnpm --filter @mandela/web dev` again. Never delete `.next` while the dev server is running.

Development demo admin: `admin@demo.mandela.school` / `demo`. These credentials are for local development only. Never use demo accounts or demo data for a real school.

### Database details

- With an empty `POSTGRES_HOST`, the API starts its own embedded Postgres. It listens on `127.0.0.1:54329`, database `mandela_demo`, user `mandela`, password `mandela_dev_pw`.
- The embedded database only runs while the API is running.
- A Postgres server on port 5432 is not the app database.
- The data folder is `backend/.devpg` and is git-ignored. Copy `backend/.env.example` to `backend/.env` if you need to change defaults.
- Known local issue: `pnpm --filter @mandela/api migrate` currently stops on a checksum mismatch for `015_admin_write_policies.sql`. Do not edit applied migrations to work around it. Recent migrations such as `072_library_desk.sql` were applied directly to the local database during development.

## 4. Checks

Run the smallest check that covers your change. Before you hand off or merge into `prod`, run the checks that match your work:

| Command | Covers |
|---|---|
| `pnpm check:theme` | raw hex colors and token allowlist |
| `pnpm --filter @mandela/api typecheck` | backend TypeScript |
| `pnpm --filter @mandela/web typecheck` | web TypeScript |
| `pnpm --filter @mandela/site typecheck` | public site TypeScript |
| `pnpm --filter @mandela/api build` | backend build |
| `pnpm --filter @mandela/web build` | web production build |
| `pnpm --filter @mandela/api test:rls` | database RLS checks (needs the local database) |
| `pnpm --filter @mandela/api test:navigation` | navigation tests |
| `pnpm --filter @mandela/api security:test` | API security regression checks |

Future test scripts are listed in `backend/apps/api/package.json` and `frontend/apps/web/package.json`.

## 5. Documentation map

- Product authority: `docs/PRODUCT-TARGET.md`, `docs/DELIVERY-PHASES.md`, `docs/PRODUCT-STATUS.md`
- Technical references: `docs/ARCHITECTURE-MAP.md`, `docs/MODULES.md`, `docs/CURRICULUM-ARCHITECTURE.md`, `docs/OFFLINE-CONSTRAINTS.md`, `docs/RECORD-FORMAT.md`
- UI constraints: `docs/SIMPLICITY.md`, `docs/FORM-NAV-STANDARDS.md`, `frontend/packages/ui/BRAND.md`
- Pilot template: `docs/PILOT-ACCEPTANCE-CHECKLIST.md`
- Backend reference: `backend/docs/PROVISIONER.md`
- Full index: `docs/README.md`
