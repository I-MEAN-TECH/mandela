# Bursar payment entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Make manual payment recording deliberate, truthful, and easy to use on laptop and phone.

**Architecture:** Keep the Next.js server page and existing payment API. Reorder the page into payment-first workbench with term summary, class collection table, and ledger. Remove PayForm's implicit/stale learner choice; make the existing shared Wizard return explicit errors and use 48px controls.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind preset, @mandela/ui.

**Spec:** docs/superpowers/specs/2026-11-25-bursar-payment-entry.md

## Global Constraints

- No payment API or database contract change.
- Never preselect a learner or claim a receipt not returned by the server.
- Keep check-answers validation and existing payment proof fields.
- Keep phone targets at least 48px high and use the responsive app shell.
- Do not alter fee allocation or accounting calculations.

## Review Focus

- Empty learner list: provide an honest state and route to the learner workspace.
- Search/class filter changes: selected learner must clear.
- API returns error: no success state; show returned error.
- Transport/server action throws: no hanging wizard; advise checking the ledger before retrying.
- Missing receipt number: recorded message must not assert that a receipt was issued.
- Narrow screen: method choices and wizard actions must remain touch-operable without horizontal overflow.

---

### Task 1: Payment-first workbench

**Files:**
- Modify: frontend/apps/web/src/app/app/money/page.tsx

- [x] Change page heading to describe payments and move Record a payment ahead of collections and ledger.
- [x] Put term figures in an adjacent desktop panel and after the form on phones; retain the by-class table and recent ledger below.
- [x] Remove hardcoded term label from the breadcrumb.
- [x] Replace “Receipt issues instantly” with accurate explanatory copy.

### Task 2: Explicit learner and payment outcomes

**Files:**
- Modify: frontend/apps/web/src/app/app/money/PayForm.tsx
- Modify: frontend/packages/ui/src/components/Wizard.tsx

- [x] Initialize learnerId empty; clear it on query/class changes and successful payment.
- [x] Render a distinct no-learners state.
- [x] Increase payment search/select/method/proof controls and shared Wizard actions to 48px minimum.
- [x] Add Wizard confirmation result type allowing a server error object without breaking existing string/null users.
- [x] Catch action failure and preserve truthful receipt outcomes; uncertain transport errors tell the bursar to check Recent payments before retry.
- [x] Keep the existing payload and required details validation.

### Task 3: Review and verify

**Files:**
- Review: files listed above and docs/PRODUCT-STATUS.md.

- [x] Run web typecheck and theme-token check.
- [ ] Inspect the diff for API/schema changes, non-token colors, and unrelated files.
- [ ] Record verification result; phone/browser workflow remains open if not visually exercised.
