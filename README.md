# MANDELA

Mandela is school management software for Kenyan private primary and junior schools. It keeps learner, attendance, and fee records that school staff can trust, and makes everyday school work easier to complete.

The project is in active development. It is not yet certified for general production use.

## What is in this repository

```
mandela/
├─ backend/                 # all server and database code
│  ├─ apps/api/             # NestJS API and scripts
│  ├─ db/                   # school, control, cluster and sync SQL
│  ├─ docs/                 # provisioner reference
│  └─ scripts/              # backup and record verification scripts
├─ frontend/                # all client and web code
│  ├─ apps/web/             # staff and school web app (Next.js)
│  ├─ apps/site/            # public website (Next.js)
│  ├─ packages/ui/          # @mandela/ui design system
│  └─ scripts/              # theme check and logo trace tools
└─ docs/                    # product and technical documentation
```

- **Backend:** NestJS, PostgreSQL, row-level security, numbered SQL migrations.
- **Frontend:** Next.js 15 App Router, React 19, Tailwind CSS 4, shared `@mandela/ui` tokens and components.
- **Database:** one database per school, with row-level security inside each school database.

## Requirements

- Node.js 20 or newer
- pnpm 10.30.1 (pinned in `package.json`)
- No Docker needed for local development; the API can start an embedded PostgreSQL server.

## Run locally

```bash
pnpm install
pnpm bootstrap:db        # start the embedded database and create the control database
pnpm provision:school    # create, migrate and seed the demo school
pnpm seed:demo           # add demo staff, learners, fees, payments and other school data
```

Start the API in one terminal:

```bash
cd backend/apps/api && npx tsx watch src/main.ts
```

The API runs on `http://localhost:4000`. A quick check: `curl http://localhost:4000/web/whoami`.

Start the web app in a second terminal:

```bash
cd frontend/apps/web && npx next dev -p 3000
```

Open `http://localhost:3000/login`. Use the local demo staff account created by `pnpm seed:demo`. Demo data and demo passwords are for local development only.

### Database notes for local development

- With an empty `POSTGRES_HOST`, the API starts its own embedded PostgreSQL on `127.0.0.1:54329` (database `mandela_demo`). It runs only while the API runs.
- Copy `backend/.env.example` to `backend/.env` if you need to change defaults.
- The data folder is `backend/.devpg` and is git-ignored.

## Checks

```bash
pnpm check:theme                                 # no hardcoded colors outside the token allowlist
pnpm --filter @mandela/api typecheck             # backend types
pnpm --filter @mandela/web typecheck             # web app types
pnpm --filter @mandela/site typecheck            # public site types
pnpm --filter @mandela/web build                 # web production build
```

## Project rules

- All frontend work goes in `frontend/`. All backend work goes in `backend/`.
- The visual theme never changes. Use `@mandela/ui` tokens and components only.
- Never commit secrets, `.env` files, or real learner data. Use synthetic data only.
- Read [AGENTS.md](AGENTS.md) before contributing.
- See [docs/README.md](docs/README.md) for the documentation index.

## License and use

This repository is publicly readable for reference and development. Do not load real school or learner data without the required privacy, access-control, backup, and school agreements.

---

*"Education is the most powerful weapon which you can use to change the world."*
