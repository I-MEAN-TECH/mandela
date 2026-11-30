# Bursar payment entry redesign

## Intent

Make recording a school payment a clear, trustworthy primary task on laptop and phone. A bursar must confirm the learner and payment proof before saving and see an honest result.

## Current findings

- The record-payment form is after a wide class table, so the primary task is visually secondary.
- The first learner is selected automatically. The selection remains after searching/filtering and after recording another payment.
- The form's catchless promise can remain unresolved if the action throws.
- Missing receipt data falls back to the claim “Receipt issued.”
- Form choices/search inputs and shared Wizard navigation buttons are 40–44px high, below the phone target.

## Goals

- Put payment entry first, with term totals beside it on desktop and below it on phones.
- Keep collections by class and the payment ledger as supporting work areas.
- Require the bursar to select the learner deliberately.
- Clear the selection when learner filters change and after a payment succeeds.
- Preserve amount/method/proof review, current method validation, API payload, and receipt/ledger behavior.
- Show API errors; for a thrown/uncertain result, tell the bursar to check the ledger before retrying.
- Never claim a receipt number when one was not returned.
- Raise the payment workflow and shared Wizard controls to at least 48px touch height.
- Keep existing theme tokens and desktop/phone shell rules.

## Non-goals

- No database/API changes, M-Pesa initiation, subscription billing, new payment rails, or accounting formula changes.
- No new chart. Payment entry is a transaction task; term figures and class comparison are enough for this screen.
- No blanket ledger rewrite; dense ledger filters/actions remain a separate audit item.

## Approaches considered

1. **Only restyle the form.** Rejected: does not solve silent learner preselection, stale selection, or unresolved errors.
2. **Rewrite the entire money module and payment backend.** Rejected for this slice: it expands into ledger and accounting decisions without school evidence.
3. **Restructure the existing payment workbench, retain API and Wizard, and repair interaction failures (chosen).** This puts the transaction first, makes the user confirm its subject, and avoids new money logic.

## Screen sketch

Laptop: payment wizard in the main column; term snapshot beside it; class collections and ledger below.

Phone: payment wizard first in one column; term snapshot, class collections, and recent payments follow.

## Decisions

- Keep the existing Wizard because it already supports validation, review, retry state, and a receipt artifact.
- Extend Wizard confirmation results additively so transaction screens can show a real server error; existing string/null callers remain valid.
- When the response is ambiguous due to a thrown transport error, instruct the bursar to inspect Recent payments before attempting another write.
- Keep original success details and receipt number where returned; if no number is returned, state that it was recorded and direct the bursar to the ledger.
- Do not add decorative KPIs/charts. Use billed, collected, outstanding, and by-class figures only to contextualize this transaction.

## Acceptance

- No learner is selected on first load, including the first record after reset.
- Search and class changes clear the selected learner; the check-answers step always names the currently selected learner.
- The payment card precedes collections and ledger in the page hierarchy.
- A successful action shows the returned receipt number or a truthful “recorded, check ledger” message.
- A returned server error is shown without success; a thrown action gives a clear uncertain-save warning.
- Method-specific required fields continue to block submission when empty.
- Payment inputs/buttons and shared Wizard controls have minimum 48px height; no new theme values are introduced.
