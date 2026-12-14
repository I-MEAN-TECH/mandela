# Operations Module Design

## Goal

Make Operations a clear school-office workbench, restore its missing child navigation, and modernize the landing route without changing APIs, permissions, migrations, or the existing ink-and-paper theme.

## Information architecture

Operations owns the work that keeps the school running outside teaching and learner wellbeing: library/sections, events, duty coverage, facilities, transport, and archive. Care remains the wellbeing area; People remains the source of learner, guardian, and staff records. Operations forms may consume those records through existing filtered controls but do not create duplicate records.

The canonical landing route is `/app/operations`. It is also a registered Operations child so the shared shell can render the Operations submodule bar on the overview and every child route. Existing child URLs remain unchanged.

## Landing workbench

The landing screen is organized around three jobs:

1. **Today** — operational counts and attention items a school lead needs first.
2. **Desks** — every registered Operations child is visible when allowed by role, with short task language and a clear next action.
3. **Operating notes** — honest empty/error-safe copy when pulse data is unavailable; no fabricated status.

Use current `@mandela/ui` components and tokens. Avoid gradients, hardcoded palette classes, dense legacy controls, and decorative charts that do not support a decision. Preserve server-side role gating and the existing pulse endpoint.

## Form rule

For Operations forms that pick a learner, use the existing `FilteredLearnerSelect` with class and stream filters and pass through stream data. For staff selection, use `FilteredStaffSelect` with role and department filters. This slice does not migrate every raw select in the application or alter server-side search.

## Responsive and accessibility contract

Desktop keeps the broad workbench layout. Phone layouts collapse to one column, retain all Operations navigation through the shared mobile submodule menu, keep important controls at least 48px high, provide visible focus, and do not rely on hover.

## Verification

Focused navigation contract, Operations helper/UI tests where available, web typecheck, theme check, production build with dev server stopped, and `git diff --check`. Authenticated browser checks use synthetic data only; without a synthetic session they are explicitly blocked.

## Out of scope

No database migrations, API/RLS changes, live providers, real learner data, new specialist roles, or full rewrite of every Operations child in this pass. The global learner/staff picker inventory remains a separate queued follow-up.
