# Phase 1 tenant-boundary lane — evidence and findings

**Branch:** `codex/mandela-phase1-tenant-security`
**Queue item:** Phase 1, “Parallel Phase 1 tenant-boundary regression lane”
**Date:** 30 November 2026 (Africa/Nairobi)
**Data:** two disposable synthetic schools (`ph1a…`, `ph1b…`), synthetic staff/learners/guardian only.

## What was added

- `backend/apps/api/src/scripts/test-tenant-boundary.ts` — boots one fresh embedded PostgreSQL cluster, provisions two synthetic schools, signs staff in through the real `POST /web/login/staff` route, and drives the real API routes over HTTP with the returned session cookie and `x-mandela-host`.
- `backend/apps/api/package.json` — `test:tenant-boundary` script.
- `run-tenant-boundary.sh` — repeatable runner; requires `NODE_ENV=test`, embedded Postgres, `PHASE1_TENANT_DISPOSABLE=yes`, unique control DB/data directory, explicit port; deletes only its own temporary cluster.

## Command and result

```
bash .planning/2026-11-30-phase1-tenant-security/run-tenant-boundary.sh
```

Result: **16/16 assertions passed, exit 0** (log: `tenant-boundary-<timestamp>.log` beside this file). The cluster directory is removed by the run.

## Matrix covered (HTTP)

| # | Role / session | Route | Operation | Expected | Result |
|---|---|---|---|---|---|
| 1 | teacher A | `/web/login/staff` | authenticate | session issued | pass |
| 2 | teacher A | `GET /web/roster/:ownClass` | read | own class rows only | pass |
| 3 | teacher A | `GET /web/roster/:otherClass` | read | no rows | pass |
| 4 | teacher A + host B | `GET /web/roster/:classA` | read | rejected, no roster | pass |
| 5 | teacher B + forged host A | `GET /web/roster/:classA` | read | rejected, no roster | pass |
| 6 | anonymous | `GET /web/roster/:classA` | read | rejected, no roster | pass |
| 7 | teacher B + host B | `POST /web/attendance` (school A learner id) | write | no school A row | pass |
| 8 | teacher A2 (other class) | `POST /web/attendance` (class A learner) | write | no row written | pass |
| 9 | teacher A | `POST /web/attendance` (own learner) | write | row written | pass |
| 10 | admin A | `POST /web/admin/retention` | admin write | allowed | pass |
| 11 | same session after DB role downgrade | `POST /web/admin/retention` | admin write | denied on next request | pass |
| 12 | same session after downgrade | `GET /web/whoami` | read | current DB role (`teacher`) | pass |
| 13 | teacher A after deactivation | `GET /web/roster/:classA` | read | rejected | pass |
| 14 | guardian A | `GET /web/guardian/profile` | read | own school profile | pass |
| 15 | guardian A + host B | `GET /web/guardian/profile` | read | rejected | pass |
| 16 | guardian A | `GET /web/staff` | staff read | rejected | pass |

## Findings (reported, not changed)

1. **Denied writes surface as HTTP 500.** Cross-tenant and cross-class attendance attempts are correctly refused by RLS (`new row violates row-level security policy for table "attendance"`) and write nothing, but the client receives `500` with an empty body instead of a 4xx permission refusal. Fixing this means choosing shared error semantics (`401/403` mapping for `42501`) across the API, so it is left to the integration owner.
2. **Unauthenticated/foreign-tenant requests return HTTP 200 with `{ error: … }`.** Authorization is enforced (no data returned), but transport status is not a denial status. Same shared-contract decision as above; the regression asserts on payload plus absence of data today.
3. **Cross-school resource ids are not distinguishable from unknown ids.** A school B attendance post naming a school A learner fails safely (RLS/FK), with no data written.

## Limitations

- Synthetic only: no real school, learner, guardian, provider, hosted database or production route was used.
- Covered roles: teacher (assigned and non-assigned class), admin, guardian. Bursar, principal, counter, driver and other specialist roles are not in this matrix.
- Tables covered over HTTP: `staff`, `learner`, `class`, `attendance`, `guardian`, settings/retention write path. Payments, messages, consent, assessments and library are not exercised here.
- Proxy trust (`x-mandela-host`, `x-forwarded-for`) is still unverified; this run sends the host header directly, as the Next server does.
- Production configuration, session revocation, login recovery and OTP delivery remain outside this lane.
