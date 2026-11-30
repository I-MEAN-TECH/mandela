# Mandela parallel branch handoff

**Prepared:** 30 November 2026 (Africa/Nairobi)

**Purpose:** Give Freebuf and Antigravity two isolated, bounded draft tasks while the integration owner continues Phase 0/1.

## Read before editing

In this order, from each assigned checkout:

1. `AGENTS.md`
2. `docs/AI/README.md`
3. `docs/PRODUCT-TARGET.md`
4. `docs/DELIVERY-PHASES.md`
5. `docs/PRODUCT-STATUS.md`
6. Your assigned task brief below and any linked technical references.

Use only relevant installed skills required by `AGENTS.md`. The delivery queue is the only active work queue. Do not revive old roadmap items. Report any task brief/queue conflict before editing.

## Assignment A — Freebuf: Phase 2 import draft

- **Branch:** `codex/mandela-phase2-import`
- **GitHub checkout:** `git clone --branch codex/mandela-phase2-import https://github.com/I-MEAN-TECH/mandela.git`
- **Task brief:** `docs/AI/phase-2-import-preparation.md`
- **Start with:** inventory the current learner/guardian import flows and their authorization, persistence, retry, and audit boundaries. Then implement only the scoped staged-import draft and synthetic tests allowed by that brief and the Phase 2 line in `docs/DELIVERY-PHASES.md`.
- **Allowed scope:** learner/guardian staged-import code and its tests, plus the assigned brief. Keep guardian matching decisions explicit and unresolved where school source-format decisions are needed.
- **Do not:** add/edit migrations; import real or personal data; send messages; touch payment flows; deploy; change shared UI/theme, queue/status/authority documents, or unrelated routes; claim the feature is pilot-ready.
- **Important:** use synthetic fixtures only; never log raw CSV, phone numbers, or row payloads. Every source row needs an explicit disposition and retry-safe behavior as specified in the brief.

## Assignment B — Antigravity: Phase 3 synthetic workflow QA draft

- **Branch:** `codex/mandela-phase3-pilot-qa`
- **GitHub checkout:** `git clone --branch codex/mandela-phase3-pilot-qa https://github.com/I-MEAN-TECH/mandela.git`
- **Task brief:** `docs/AI/phase-3-workflow-preparation.md`
- **Start with:** inspect the existing pilot checklist and workflow/test harnesses, then build reproducible, test-only synthetic workflow scripts for the roles and cases in that brief.
- **Allowed scope:** test-only scripts/fixtures with synthetic data and the assigned brief. Keep parent messaging and operator restore scenarios gated where their prerequisites are absent.
- **Do not:** change production app/API behavior or migrations; provision/contact a school; use real learner/staff data; send live messages/payments; run production actions; change shared UI/theme, queue/status/authority documents, or unrelated tests.
- **Evidence:** capture exact commit, command/environment, role/device/network, sanitized outcomes, row-count/audit references where available, duration/help, and limitations. Unimplemented or unverified flows are `blocked`, never `pass`.

## GitHub sync and integration boundary

The canonical remote is `https://github.com/I-MEAN-TECH/mandela` (`origin`). `main` is pushed at `2f12583`. Both assigned branches now exist on GitHub and include that checkpoint. Phase 2 also contains its staged import mapping commit and a NodeNext import fix; its synthetic suite passed 62 assertions and the focused strict TypeScript check passed. Phase 3 currently has no unique code commit.

A working copy still needs disk where the AI coding tool runs. GitHub keeps the branch history safely remote; it does not remove the checkout needed to edit files. Do not use the old local worktree paths. Clone your assigned branch, and after each small verified change, commit and push it to the same branch. For an existing clone:

```sh
git fetch origin
BRANCH=codex/mandela-phase2-import # use codex/mandela-phase3-pilot-qa for Phase 3
git switch "$BRANCH"
git pull --rebase origin "$BRANCH"
git push origin "$BRANCH"
```

Do not push directly to `main` or merge the other AI's branch. Fetch and review its commits; the integration owner decides when to combine them. Phase 0/1 gates remain open, so the Phase 2 and Phase 3 work is draft-only. No merge, real records, school setup, production action, or live provider activity is authorized until the relevant gate allows it.

## Required reply before and after work

Before coding, report the exact queue line, files you plan to touch, relevant skills, dependencies, and acceptance evidence. At handoff, report branch/base commit, changed files, commands and results, migration/API impact (`none` if none), gaps, and confirmation that no real data/provider was touched.
