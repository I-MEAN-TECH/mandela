# Teacher attendance redesign

## Intent

Make `/app/mark` a dependable daily attendance workbench for teachers using a phone. The screen must show what remains unmarked, make each learner's recorded state explicit, and report the actual outcome of saving.

## Why this slice

Attendance is a first-pilot workflow in `docs/PRODUCT-TARGET.md`. The current screen defaults a null mark to `present`, allowing an untouched learner to look recorded, and ignores failed API results while showing a success state. These are trust failures, not cosmetic preferences.

## Goals

- Preserve existing attendance API and offline outbox.
- Let a teacher select a class instead of silently choosing the first class.
- Represent a null mark as **Not marked**; never imply presence before teacher action.
- Show meaningful totals for present, late, absent, excused, and not marked.
- Prevent save while any learner is unmarked.
- Show success only after a successful server action or explicitly queued offline work; show actionable error on failure.
- Keep learner identity and four attendance choices usable by touch, keyboard, and screen readers on narrow phones.
- Use existing `@mandela/ui` components and tokens.

## Non-goals

- No new attendance API, schema, role policy, chart, trend KPI, or bulk workflow.
- No redesign of unrelated dashboards or modules in this slice.
- No claim of offline correctness beyond the existing queued operation behavior.
- No new color palette or theme changes.

## Approaches considered

1. **Rebuild the complete classroom and dashboard surface.** Rejected for this slice: it expands beyond validated pilot tasks and risks the existing data path.
2. **Polish the current mark buttons only.** Rejected: it leaves first-class selection absent and does not address ambiguous missing marks and save failures.
3. **Redesign the attendance route as a focused workbench over the existing API (chosen).** Adds class selection and explicit states while retaining the current server and offline contracts. This is the smallest change that closes the observed trust gaps.

## Screen sketch

```text
Classroom / Attendance                         25 November
Mark today's roll
Choose a class and record each learner's status.

[ Class: Grade 4 East  v ]
18 learners · 14 marked · 4 remaining
[Present 12] [Late 1] [Absent 1] [Excused 0] [Not marked 4]

Learner name                         [Present] [Late] [Absent] [Excused]
Admission number                     selected state is explicit
...

[Save attendance — disabled until all 18 are marked]
Error or saved/queued status appears beside the action.
```

The visual treatment stays within the ink-and-paper theme. Status is conveyed with text and selected state, not color alone.

## Acceptance

- `mark === null` renders as not marked and is excluded from all four recorded status totals.
- The page selects a valid requested class or a safe first available class; invalid ids do not get sent to `getRoster`.
- Changing class loads that class roster through the existing server-rendered route.
- Save is unavailable until every roster row has an explicit supported status.
- An API error is visible and leaves the saved state false; successful saves show saved; offline enqueue shows queued.
- Empty classes and no classes have useful distinct guidance.
- Existing theme tokens and API contract remain unchanged.

## Decisions left to implementation

- Use a GET class selector on `/app/mark` so navigation and refresh preserve the selection.
- Keep counts as compact text-led status summaries, not decorative chart cards: the teacher's immediate task is completing a roll, and a chart would add little value here.
- Keep attendance choices per learner and do not add “mark all present”; explicit attendance is safer until a named pilot school validates that shortcut.
