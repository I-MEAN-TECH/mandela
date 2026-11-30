# Mandela Phase 0/1 branch handoff

**Prepared:** 30 November 2026 (Africa/Nairobi)
**Starting checkpoint:** `main` at `06638f5` (the handoff commit will advance this checkpoint)

## Direction

All AI contributors are assigned to Phase 0/1. Phase 2 and Phase 3 branches are parked until both Phase 0 and Phase 1 gates pass and the owner activates the next phase. The two active branches below have separate file and problem boundaries. Do not share a checkout or branch between AI tools.

## Read before editing

1. `AGENTS.md`
2. `docs/AI/README.md`
3. `docs/PRODUCT-TARGET.md`
4. `docs/DELIVERY-PHASES.md`
5. `docs/PRODUCT-STATUS.md`
6. Relevant technical references and skills for your assigned lane.

Use only relevant installed skills. The delivery queue is authoritative; report any conflict before editing. Before coding, each agent states its assigned queue line, intended files, dependencies, skills, and acceptance evidence.

## Assignment A — Phase 0 browser acceptance

- **Branch:** `codex/mandela-phase0-ui-acceptance`
- **Clone:** `git clone --branch codex/mandela-phase0-ui-acceptance https://github.com/I-MEAN-TECH/mandela.git`
- **Queue item:** Phase 0, “Parallel Phase 0 browser acceptance”.
- **Scope:** existing teacher attendance and bursar payment screens only. Verify keyboard-only attendance marking; retryable attendance network failure stays queued and recovers; online API error copy is accessible and does not leak server details; bursar failed/uncertain save and retry do not lose or duplicate a payment; receipt feedback; responsive shell clearance at 320px, 390px, and 1440px.
- **Allowed:** existing teacher/bursar web routes and focused tests; synthetic browser scripts and sanitized evidence in the assigned `.planning/` folder. Preserve existing UI/theme tokens and APIs.
- **Do not:** edit API/RLS/migrations, queue/status/authority docs, or unrelated routes; use real school data, send money/messages, deploy, or claim pilot readiness.
- **Acceptance:** repeatable authenticated synthetic browser evidence per scenario, including command, commit, viewport/input/network condition, observable outcome, and limitations. A blocked browser runtime is reported as blocked, not passed.

## Assignment B — Phase 1 tenant and RLS regression

- **Branch:** `codex/mandela-phase1-tenant-security`
- **Clone:** `git clone --branch codex/mandela-phase1-tenant-security https://github.com/I-MEAN-TECH/mandela.git`
- **Queue item:** Phase 1, “Parallel Phase 1 tenant-boundary regression lane”.
- **Scope:** expand existing API/RLS regression coverage for pilot roles, sensitive records, cross-school HTTP reads/writes, and role/status changes after a token/session exists. Fix defects limited to API/test code when directly required and covered by acceptance tests.
- **Allowed:** API authorization/tenant-resolution code when directly required, focused API security tests, RLS test scripts, and sanitized synthetic evidence. No migrations or shared schemas/contracts.
- **Do not:** assign migration numbers, change migrations, alter the other branch's teacher/bursar UI, change shared queue/status/authority docs, use real school/learner data, call a live provider, or deploy. If a defect needs a migration/shared contract, report it to the integration owner and stop that change.
- **Acceptance:** fresh uniquely named disposable PostgreSQL plus authenticated synthetic HTTP checks; explicit role × route/table × operation matrix; positive in-scope cases; denied out-of-scope cases; no cross-school row leakage; and verified role/status behavior for an already-issued session. Report exact command, environment, commit, results, and remaining gaps.

## Sync, commit, and merge

Each AI uses its own clone/checkout. After every small verified unit, commit and push to its assigned branch:

```sh
git fetch origin
git switch <your-assigned-branch>
git pull --rebase origin <your-assigned-branch>
# Make one scoped change and run its acceptance checks.
git add <only-your-assigned-files>
git commit -m "test: verify assigned Phase 0/1 workflow"
git push origin <your-assigned-branch>
```

Do not push directly to `main`, merge the other lane, or continue on the parked Phase 2/3 branches. The integration owner reviews both branches, handles any required shared contract/migration work, and integrates verified changes. A lane passing its own tests does not pass the phase gate. Phase 0 must pass before Phase 1 is declared passed; both gates must pass before Phase 2/3 are activated.

## Required handoff

Report branch and base commit, queue item, changed files, commands/environment/results, API or migration impact, limitations, and confirmation that no real data or live provider was touched. The integration owner records verified evidence in `docs/PRODUCT-STATUS.md` and updates gate status on `main` only after independent review.
