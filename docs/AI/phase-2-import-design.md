# Phase 2 import draft — findings, verdict, and staged-import design

**Branch:** `codex/mandela-phase2-import` (local only, base `736232c`)
**State:** non-integrating draft. Phase 2 is queued and Phase 0/1 gates are open. Nothing here is merged, deployed, or available to a school.
**Data:** synthetic fixtures only. No real learner, guardian, or staff record was read, written, or logged.

## 1. What was inspected

Server:

- `backend/apps/api/src/web/queries.ts`
  - `importLearnersCsv` (line 5464) — direct-write learner CSV import
  - `importGuardians` (line 2910) — direct-write guardian import
  - `mapSwitchRow` (line 9020), `createSwitchingImport` (9032), `commitSwitchingImport` (9061), `listSwitchingImports` (9130) — staged path
- `backend/apps/api/src/web/web.controller.ts`
  - `POST admin/learners/import-csv` (1814), `POST admin/guardians/import` (927)
  - `GET admin/switching` (3022), `POST admin/switching/create` (3030), `POST admin/switching/commit` (3040)
- `backend/db/school/028_lifecycle_platform.sql` — `switching_import` table (104) and its RLS (186–192)

Web:

- `frontend/apps/web/src/app/app/people/learners/ImportClient.tsx` — only caller of the direct-write action
- `frontend/apps/web/src/app/app/settings/switch-import/SwitchImportClient.tsx` — staged path UI (paste/upload → map → commit)
- `frontend/apps/web/src/lib/api.ts` — `importLearnersCsvAction` (1471), `importGuardiansAction` (900), `getSwitchingImports` (2017), `createSwitchingImportAction` (2020), `commitSwitchingImportAction` (2023)

## 2. Confirmed current behaviour (not a proposal)

**Direct-write path.** `importLearnersCsv` authorises admin/principal, then inside one RLS session:

1. Splits `csvText` on `/\r?\n/` **before** any quote handling, then runs a per-line quote parser.
2. Resolves headers through an alias table (good), requires `first_name` + `last_name`.
3. For each row: if `admission_no` matches an existing learner it **updates** that learner's names, gender, date of birth, class and boarding with no confirmation; otherwise it inserts.
4. Unknown class code resolves to `class_id = NULL` with no message.
5. If a guardian phone is present it upserts `guardian` `ON CONFLICT (phone) DO UPDATE SET full_name = ...` and links the learner.
6. Rejections are collected as `{line, message}` and the loop continues.

**Staged path.** `switching_import` already has the right shape: `raw`, `mapped`, `errors`, `state ∈ (pending, mapped, imported, failed)`, `imported_count`, `created_by`, and audit rows `switching.upload` / `switching.commit`. `commitSwitchingImport` does `SELECT ... FOR UPDATE`, refuses a second commit when `state = 'imported'`, and runs the whole commit in one transaction. `mapSwitchRow` keeps a row only when first and last name are present.

## 3. Defects found (draft findings, not yet fixed)

| ID | Severity | Finding | Where |
|---|---|---|---|
| D1 | high | Newline split happens before quote handling, so a quoted value containing a line break becomes two rows with shifted columns. | `queries.ts:5472` |
| D2 | high | Existing learners are silently overwritten by admission-number match; no review, no per-field diff, no correction audit beyond the learner row. | `queries.ts:5519` |
| D3 | high | Unknown class code imports the learner with no class and no warning; the school only discovers it later. | `queries.ts:5514`, `:9088` |
| D4 | high | Guardian upsert can overwrite an existing guardian's name from a spreadsheet cell, and silently merges two children who share a number. | `queries.ts:5533` |
| D5 | medium | Staged path loses row alignment: rejected rows are dropped from `mapped`, and `errors` records "row N" of the submitted array rather than the source line. Source counts cannot be reconciled. | `queries.ts:9032-9058` |
| D6 | medium | `switching_import` read policy is `USING (true)`, so every staff role can read staged `raw`/`mapped` payloads, which contain guardian phones. | `028_lifecycle_platform.sql:187` |
| D7 | medium | Admission numbers are generated with `max(...)+1` per row inside the loop; two concurrent commits can mint the same number. | `queries.ts:9082`, `:5536` |
| D8 | medium | A lost commit response is not recoverable: retry throws "already imported — never twice" instead of returning the prior result, so the operator cannot tell success from failure. | `queries.ts:9074` |
| D9 | low | No BOM strip on the direct path, so a BOM before the first header defeats alias matching and the whole file is rejected as missing `first_name`. | `queries.ts:5471` |
| D10 | low | Staged mapping stores raw gender/boarding/date strings; coercion happens silently at commit time. | `queries.ts:9089-9097` |
| D11 | info | No retention or deletion rule for `switching_import.raw`, which holds personal data indefinitely. | `028:108` |

## 4. Verdict

**Harden `switching_import`; retire the direct-write learner CSV path.** Do not build a third import mechanism.

Reasons: the staging table, states, RLS write gate, audit actions and the map→commit UI already exist and match the queue's required shape (preview, validation, explicit commit). The direct-write path is the unsafe one and its only caller is a single screen. Guardian import stays a separate, explicit surface: the brief puts staff import out of scope and guardian matching needs the school's decision.

Concretely, the hardened path must add: source-line-preserving dispositions (D5), unknown-class review instead of silent null (D3), no silent update of existing learners (D2), explicit guardian match/merge decisions (D4), a commit idempotency key (D8), a school-scoped read policy (D6), and a retention rule (D11).

## 5. Column contract (proposed)

| Canonical | Essential | Notes |
|---|---|---|
| `first_name`, `last_name` | yes | Row rejected without them. |
| `admission_no` | no | If present and already on the register, the row goes to human review (create vs update). Absent means the system assigns; proposed numbering needs a school decision. |
| `class_code` | no | Must match an existing class code or the row needs review. Never silently null. |
| `gender` | no | `M`/`F` normalised; anything else needs review. |
| `date_of_birth` | no | Strict `YYYY-MM-DD`. Other formats need a school decision before acceptance. |
| `boarding` | no | yes/no/boarder/day normalised to `true`/`false`. |
| `guardian_name`, `guardian_phone` | no | Phone normalised to `2547…`/`2541…`. A shared number with the same name is sibling linking; with a different name it needs review. |
| `guardian_email` | no | Malformed value needs review, never blocks the learner. |
| Deferred | — | UPN/UPI, fees/opening balance, house, dorm, transport, medical, consent, staff. Not in this draft. |

## 6. Disposition model

Every source row ends as exactly one of:

- `ready` — creatable once the operator commits.
- `needs_review` — plausible but ambiguous (unknown class, duplicate admission number, existing learner, phone/name conflict, unrecognised gender or boarding).
- `rejected` — cannot be created (missing name, invalid date, invalid phone).

Each row carries `sourceRow` (the physical line in the file), the canonical `mapped` object, and human-readable `reasons`. `partitionForCommit` puts every row in exactly one bucket, so a commit can only be assembled from accounted-for rows. The required reconciliation sentence — imported + rejected + excluded + duplicate = source rows — is therefore computable rather than asserted.

## 7. Preview, commit, retry, rollback (design)

- **Preview** parses and maps only: zero writes to `learner`, `guardian`, `learner_guardian`, `class`. The only permitted write is staging metadata (`switching_import` row plus `switching.upload` audit).
- **Commit** takes the staged id plus an operator-confirmed subset, re-reads the staged rows `FOR UPDATE`, re-validates against current class codes and current admission numbers (the register may have moved since preview), and writes inside one transaction. Any thrown error rolls back the whole file — a half-imported roster is worse than none.
- **Retry/idempotency**: commit carries an operator-supplied idempotency key stored on the import row. A repeat with the same key returns the stored result (`imported`, per-row outcomes) instead of re-inserting or throwing. A different key against an already-imported id is refused.
- **Partial failure**: not allowed to be silent. A mid-file database failure rolls back and the import returns to `mapped` with a recorded error; rows keep their dispositions. Per-row `rejected`/`needs_review` are *not* database failures — they are reported outcomes.
- **Rollback/correction** after a successful commit needs an explicit, audited correction path. Not designed here; it needs the owner's rule on deleting imported learners.

## 8. Privacy and authorisation requirements

- `switching_import` read must be limited to the roles that may import (proposed: admin/principal, matching the existing write policy) instead of `USING (true)`.
- `raw` is personal data: never logged, never included in audit payloads, deleted or redacted after the school's agreed retention window.
- No guardian message, consent flag, or fee record may be created from an import.
- Commit stays admin/principal only; every commit and correction writes an audit row.

## 9. Synthetic acceptance cases

Implemented and passing at the mapping level in `learnerImport.test.ts` (62 assertions):

| ID | Input | Expected |
|---|---|---|
| C-01 | Two clean rows | both `ready`; header errors none |
| C-02 | BOM + CRLF | first header parsed; two records; lines 2–3 |
| C-03 | `"Otieno, Jr"` | one cell, column count unchanged |
| C-04 | Guardian name containing a newline | one record, newline preserved |
| C-05 | Unterminated quote | flagged; file not `ok` |
| C-06 | `last_name` twice | duplicate header; file not `ok` |
| C-07 | `class` + `grade` together | ambiguous-column error |
| C-08 | No `last_name` column | missing-required-column error |
| C-09 | Blank line between rows | not a record; source lines preserved |
| C-10 | Empty last name | `rejected` + reason |
| C-11 | Class `Grade 99` with class list `Grade 6` | `needs_review` naming the code |
| C-12 | `2026-02-30`, `12/03/2015` | both `rejected` |
| C-13 | `12345` as phone | `rejected`; `0712345678` → `254712345678` |
| C-14 | Two learners, same phone, same guardian name | both `ready` (siblings) |
| C-15 | Same phone, different guardian names | both `needs_review` |
| C-16 | Same admission number twice in file | both `needs_review` |
| C-17 | Admission number already on register | `needs_review` (create vs update) |
| C-18 | Only names supplied | `ready` |
| C-19 | `Surname, Adm No, Parent Phone, First Name` | aliases resolve correctly |
| C-20 | 4 rows: valid, no first name, unknown class, bad phone | 1/1/2 buckets, sum = 4, lines 3 and 5 reported |
| C-21 | Header row only | no rows; not `ok` |
| C-22 | `+254…`, `254…`, 9-digit, `01…`, letters, too short | normalised or `null` |
| C-23 | `2024-02-29`, `2026-02-29`, `2024-2-9` | true, false, false |

Commit-level cases, covered in `learnerImportCommit.test.ts`: C-24 reconciliation totals for a mixed file, C-25 explicit approval moves a review row into the queue, C-26 an approval naming a non-review row blocks the commit, C-27 a blank idempotency key blocks the commit, C-28 duplicate admission numbers block the commit without leaking the number into the message, C-29 an empty queue is refused, C-30 a structurally unusable file is refused, C-31 the queue is deterministic in source order, C-32 the commit/replay/refuse retry matrix, C-33 the reconciliation sentence.

Not yet covered (needs a disposable database, deliberately out of this slice): preview-writes-nothing, commit transaction row accounting, concurrent admission numbering, mid-file failure rollback, RLS enforcement of the read scope, retention deletion. The idempotency decision is implemented, but nothing persists the key yet. Admission-number minting deliberately stays out until the school confirms whether its numbers are authoritative and in what format (§11.1).

## 10. What this draft implements now

- `backend/apps/api/src/imports/learnerImport.ts` — pure parser and mapper: BOM, CRLF/CR, quoted commas, embedded newlines, doubled quotes, duplicate/ambiguous header detection, alias resolution, normalisation of gender/boarding/phone/date, per-row dispositions with source lines, duplicate and existing-admission review, guardian phone/name conflict review, and `partitionForCommit`.
- `backend/apps/api/src/imports/learnerImport.test.ts` — synthetic cases C-01…C-23.
- `backend/apps/api/src/imports/learnerImportCommit.ts` — pure commit planning: `buildCommitPlan` (reconciliation totals, approval of named `needs_review` rows, source-line ordering, duplicate-admission guard, blockers) and `decideCommitRetry` (commit / replay / refuse), plus `reconciliationSentence` for the operator-facing proof that every row was accounted for.
- `backend/apps/api/src/imports/learnerImportCommit.test.ts` — synthetic cases C-24…C-33.

Both are dependency-free so they can be tested without a database or a tenant. **Not wired**: no controller endpoint, no query change, no UI change, no migration. Wiring waits on the verdict being accepted and on the school's source-format decisions below.

## 11. Open decisions that need the school or owner

1. Their actual export columns, and whether their admission numbers are authoritative.
2. Whether a matching admission number means update (and with whose approval) or always a human decision.
3. Sibling/guardian linking: same phone is not proof of the same guardian.
4. Accepted date formats; whether `dd/mm/yyyy` is tolerated.
5. Maximum file size/rows, and the retention window for staged raw rows.
6. Whether UPN/UPI is required for the first pilot.
7. Who may delete or correct an imported learner after commit.

## 12. Verification and branch state (30 Nov 2026)

Branch `codex/mandela-phase2-import` on `https://github.com/I-MEAN-TECH/mandela`, after a fresh clone of the assigned branch (`BRANCH-HANDOFF.md` retired the old local worktree checkouts).

- Head at verification: `c923647` — merge of `main` `c459216` into the branch.
- This draft landed as `d55a1ed` (identical content to the earlier local `2e2cd64`; the hash changed when the branch was re-committed), followed by `19cb99e fix(phase2): use NodeNext test import extension`.
- Commands run from the clone. The clone has no installed dependencies, so both tools are borrowed from the main workspace checkout:
  - `node "C:/Users/lewis/Desktop/mandela/node_modules/.pnpm/tsx@4.23.13/node_modules/tsx/dist/cli.mjs" backend/apps/api/src/imports/learnerImport.test.ts` → **62 passed, 0 failed** (synthetic fixtures only).
  - `tsc --noEmit --strict --target es2022 --module nodenext --moduleResolution nodenext --skipLibCheck` scoped to the two files → exit 0. The `nodenext` resolution is required by `19cb99e`.
- Not run: full `pnpm --filter @mandela/api typecheck` (no installed dependencies in the clone; the scoped check covers the new code only), any database test, any browser test.
- Both synthetic suites: `learnerImport.test.ts` → **62 passed, 0 failed**; `learnerImportCommit.test.ts` → **43 passed, 0 failed** (105 assertions, synthetic fixtures only).
- `tsc --noEmit --strict … --module nodenext --moduleResolution nodenext` over all four files → exit 0.
- Scope confirmed at this head: mapping and commit-planning level only. No endpoint, query, UI, migration or theme change, and nothing serves these modules yet.
