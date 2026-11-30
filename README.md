# MANDELA — School work, made easier to trust

> **Project state (25 November 2026):** Mandela is an actively developed product, not yet a generally available, production-certified school platform. This repository contains substantial working code and historical verification records; readiness must be checked against the current commit and `docs/PRODUCT-STATUS.md`. The January 2027 objective is a small, founder-assisted pilot only if the gates in `docs/DELIVERY-PHASES.md` pass.

## Start here

- **Product target and customer hypothesis:** [docs/PRODUCT-TARGET.md](docs/PRODUCT-TARGET.md)
- **Only active delivery queue:** [docs/DELIVERY-PHASES.md](docs/DELIVERY-PHASES.md)
- **Current readiness and evidence:** [docs/PRODUCT-STATUS.md](docs/PRODUCT-STATUS.md)
- **AI and contributor rules:** [AGENTS.md](AGENTS.md)
- **Detailed module and architecture references:** see [docs/README.md](docs/README.md)

*"Education is the most powerful weapon which you can use to change the world."*
**Built for liberation. Designed for simplicity.**

The product is being narrowed around dependable learner, attendance, and fee
records and fast daily work for school staff. The first customer and pilot scope
are hypotheses to test with schools, not market proof. See the product target.

---

## Repository layout

```
mandela/
├─ frontend/            # the web app (Vercel)
│  └─ packages/
│     └─ ui/            # @mandela/ui — the shared design system
│        ├─ tokens.css          # single source of visual truth (light + dark)
│        ├─ tailwind.preset.ts  # Tailwind v4 preset (web + NativeWind)
│        └─ src/                # RoleShell, Button, Card/Money, Skeleton...
│
├─ backend/             # API source and database schema; production hosting is not certified
│  ├─ db/
│  │  ├─ school/        # per-school schema (001_schema.sql, 002_rls.sql)
│  │  ├─ control/       # provisioner control-plane schema
│  │  └─ powersync/     # offline sync rules (per-role scopes)
│  └─ docs/
│     └─ PROVISIONER.md # historical target spec; some steps are not implemented
│
├─ mobile/              # planned Expo app; currently README/spec only
│  └─ README.md
│
├─ desktop/             # planned Tauri shell; currently README/spec only
│  └─ README.md
│
└─ .agents/             # workspace skills (design, security, DB, Next.js...)
```

## Intended deployment (not yet certified)

| Surface | App | Hosted on |
|---|---|---|
| Web | Next.js App Router source exists | Hosting and production behavior require current verification |
| API / backend | NestJS + PostgreSQL source exists | Deployment, provisioning, and optional infrastructure are not certified |
| Mobile | Expo plan only; implementation deferred | No app build |
| Desktop | Tauri plan only; implementation deferred | No app build |

## Product and engineering constraints

1. **Short role-specific paths** — a product target to validate with staff, not a claim that every role already meets a tap limit.
2. **Money is integer cents** (`bigint`) everywhere — DB, API, UI (`Money`
   component). Never floats.
3. **One gold primary action per screen** — `Button variant="primary"`.
4. **Skeletons, never spinners** — optimistic updates on money/attendance.
5. **Access is enforced server-side and in PostgreSQL** — verify every pilot role and data path before using real school data.
6. **Consent, privacy, retention, and deletion** — product requirements that need legal review and current operational evidence; they are not asserted as compliant by this README.
7. **Theme tokens** — keep shared visual tokens in the UI package and run `pnpm check:theme` when the toolchain is available.

## Shared-token direction

The current web UI imports the shared design tokens. The other surfaces are future work:

- Web: `frontend/packages/ui/tokens.css` + `tailwind.preset.ts`
- Mobile (NativeWind): planned; no app implementation yet
- Desktop: planned web wrapper; no Tauri implementation yet

## Implementation and readiness

The repository contains a substantial web/API application, database migrations,
and shared UI. Some historical records report successful demo and load gates;
those results are not proof about the current commit or a production school.
Native apps are not implemented. Authentication, integrations, imports,
backups, and module readiness must be checked against the evidence ledger in
[`docs/PRODUCT-STATUS.md`](docs/PRODUCT-STATUS.md).

## Quick start (dev — no Docker needed)

```bash
pnpm install
pnpm bootstrap:db        # starts embedded Postgres, sets up control plane
pnpm provision:school    # creates + migrates + seeds the demo school
pnpm --filter @mandela/api test:rls   # proves data isolation between roles
pnpm dev                 # runs the API (PORT=4000)
pnpm seed:demo           # staff, learners, fees, payments, attendance, homework
pnpm trace:logo          # mandela.png -> scripts/logo-traced.json (SVG path)
pnpm seed:branding       # loads the traced logo + role nav into school_settings

# Then the web app (second terminal):
pnpm --filter @mandela/web dev   # http://localhost:3000

# Local demo credentials and accounts are development-only. Never reuse them
# for a pilot or production school; see the seed scripts and runbook.

# Provision a real school:
pnpm provision:school '{"name":"St Mary''s","slug":"stmarys","admin":{"name":"J. Doe","email":"jd@stmarys.ac.ke","phone":"254712345678"}}'
```

The dev database is a user-space Postgres 17 (no admin rights, no service).
On the VPS, `docker compose -f backend/docker-compose.yml up -d` replaces it.
If port 54329 is taken, set `DEV_PG_PORT` (see `backend/.env.example`).

These commands describe local development only. They do not provision a
production school or authorize loading real learner data. Follow the active
security, privacy, restore, and pilot gates in
[`docs/DELIVERY-PHASES.md`](docs/DELIVERY-PHASES.md) first.
