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
- **Worktree:** `C:\Users\lewis\.codex\worktrees\mandela-phase2-import\mandela`
- **Task brief:** `docs/AI/phase-2-import-preparation.md`
- **Start with:** inventory the current learner/guardian import flows and their authorization, persistence, retry, and audit boundaries. Then implement only the scoped staged-import draft and synthetic tests allowed by that brief and the Phase 2 line in `docs/DELIVERY-PHASES.md`.
- **Allowed scope:** learner/guardian staged-import code and its tests, plus the assigned brief. Keep guardian matching decisions explicit and unresolved where school source-format decisions are needed.
- **Do not:** add/edit migrations; import real or personal data; send messages; touch payment flows; deploy; change shared UI/theme, queue/status/authority documents, or unrelated routes; claim the feature is pilot-ready.
- **Important:** use synthetic fixtures only; never log raw CSV, phone numbers, or row payloads. Every source row needs an explicit disposition and retry-safe behavior as specified in the brief.

## Assignment B — Antigravity: Phase 3 synthetic workflow QA draft

- **Branch:** `codex/mandela-phase3-pilot-qa`
- **Worktree:** `C:\Users\lewis\.codex\worktrees\mandela-phase3-pilot-qa\mandela`
- **Task brief:** `docs/AI/phase-3-workflow-preparation.md`
- **Start with:** inspect the existing pilot checklist and workflow/test harnesses, then build reproducible, test-only synthetic workflow scripts for the roles and cases in that brief.
- **Allowed scope:** test-only scripts/fixtures with synthetic data and the assigned brief. Keep parent messaging and operator restore scenarios gated where their prerequisites are absent.
- **Do not:** change production app/API behavior or migrations; provision/contact a school; use real learner/staff data; send live messages/payments; run production actions; change shared UI/theme, queue/status/authority documents, or unrelated tests.
- **Evidence:** capture exact commit, command/environment, role/device/network, sanitized outcomes, row-count/audit references where available, duration/help, and limitations. Unimplemented or unverified flows are `blocked`, never `pass`.

## Branch state and integration boundary

Both branches currently start at `736232c`. The current Phase 0/1 source work in the primary `main` worktree is not included. Some authority docs, briefs, and migrations 057–058 were copied into the worktrees as local context; do not stage or commit copied context or migration files. Keep each branch limited to its assignment and report the base commit.

There is no blocker to starting these isolated draft tasks. They are not merge-ready product work: Phase 0/1 gates remain open. Do not merge until the integration owner has established a current checkpoint, the relevant phase is activated, and the branch has been rebased, reviewed, and reverified. No real-data, school, production, or live-provider activity is authorized by this handoff.

## Required reply before and after work

Before coding, report the exact queue line, files you plan to touch, relevant skills, dependencies, and acceptance evidence. At handoff, report branch/base commit, changed files, commands and results, migration/API impact (`none` if none), gaps, and confirmation that no real data/provider was touched.
