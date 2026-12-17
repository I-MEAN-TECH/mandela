# Security and performance pass — 17 December 2026

## Scope and result

Defensive review of the owned Mandela API and Next.js school app, guided by the Claude-Red API, authentication, authorization, tenant isolation, error handling, and resource-use checklists. Tests used only the local synthetic demo and a fresh isolated PostgreSQL 17 RLS cluster. No production host, real learner data, or live provider was contacted.

The review found and fixed one confirmed information disclosure in API 5xx responses and removed duplicate request-scoped identity/bootstrap work in the shared server API client. The local production build and all tested synthetic flows passed. This is scoped evidence, not a full penetration test or production-readiness claim.

## Findings

| ID | File / path | Finding and impact | Disposition |
| --- | --- | --- | --- |
| SEC-ERR-01 | `backend/apps/api/src/status-exception.filter.ts`; all API exception responses | Unhandled exceptions and 5xx `HttpException`s returned their raw message to clients, which can reveal SQL/schema or other internal details. | Fixed: 5xx responses now use `Internal server error`; valid 4xx messages remain actionable. Added six focused regression cases in `backend/apps/api/src/status-exception.filter.test.ts`. |
| PERF-WEB-01 | `frontend/apps/web/src/lib/api.ts`; root/app layout data reads | The root layout reads bootstrap both for `generateViewport` and rendering, and the app shell and child pages can request the same identity/bootstrap again during one server render. Cookie storage was also read twice per API request. | Fixed: React request-scoped `cache` deduplicates `whoami` and bootstrap reads within a render; one cookie-store read now supplies tenant and session. No cross-request user-data cache was added. |
| SEC-RATE-01 | `backend/apps/api/src/web/web.controller.ts`; login, registration and Daraja caller-IP throttles | These paths trust the first `x-forwarded-for` value. Whether the production edge strips and sets that header is not established by this local review; if untrusted clients can set it through to the API, they can rotate the address used by IP throttles. | Open deployment check: verify the actual proxy sanitizes this header before public exposure. The source was not changed because the deployment proxy topology is not verified and replacing it blindly could collapse all users behind one proxy IP. |

Known payment finding check: the current `confirmPayment` query joins on `p.learner_id`; the earlier report about `pa.learner_id` does not reproduce in current `main` source.

## Verification evidence

Environment: Windows local development machine, `NODE_ENV` development for API/web, synthetic `admin@demo.mandela.school` account, local API on port 4000, local Next production server on port 3001. Run date: 17 December 2026.

| Check | Result |
| --- | --- |
| `pnpm --filter @mandela/api typecheck` and `pnpm --filter @mandela/api build` | Passed |
| `pnpm --filter @mandela/web typecheck` and `pnpm --filter @mandela/web build` | Passed; optimized build generated 92 routes |
| `pnpm check:theme` | Passed across 299 source files |
| `pnpm --filter @mandela/api security:test` | Passed: tenant-bound tokens, expiry, active/role refresh, OTP and production configuration assertions |
| `pnpm --filter @mandela/api test:status-exceptions` | Passed six cases: generic 5xx, invalid status, and safe 4xx messages |
| API approval, people-access, and navigation suites | Passed |
| Web API-error, navigation, payment-form, and ledger suites | Passed |
| Fresh disposable PostgreSQL 17 `test:rls` run | Passed all behavioral assertions for guardian, teacher, bursar, counter, principal and admin scopes; isolated cluster stopped after the run. Its generated temporary data directory remains because the local command guard rejected recursive cleanup. |
| Authenticated synthetic HTTP smoke across every built `/app` route (72 routes), before and after | All 72 returned 2xx in both runs. Baseline p50/p95/max: 35/90/232 ms; after p50/p95/max: 33/73/213 ms. These are single sequential local samples, so the small difference is not a robust performance claim. |
| Authenticated API smoke: `/web/whoami`, `/web/bootstrap`, `/web/admin/pulse`, `/web/money/collections`, `/web/money/pending` | All returned 200 in both runs; after-change sample was 3–11 ms. |
| `git diff --check` | Passed before documentation update; rerun before commit |

The comparable samples used the same local production mode, same synthetic admin session, same 72 routes, and sequential requests. They are one run each, not a load test; the measured differences may be noise. The API client now avoids redundant identity/bootstrap work by construction, but no broad speedup is claimed. API timing coverage is representative, not every API route. The HTTP checks verify server responses; they do not exercise every button, browser interaction, screen reader, device size, or user role.

## Remaining evidence

- Confirm the public deployment proxy strips/replaces `x-forwarded-for` before the API trusts it for throttling.
- Run role-specific browser interaction and accessibility checks on real target devices before pilot use.
- Establish repeatable production-like load baselines with representative synthetic concurrency before making broad performance claims.
- Recheck API routes not represented by the five endpoint smoke set, especially external callbacks and state-changing workflows, in their dedicated acceptance suites.
