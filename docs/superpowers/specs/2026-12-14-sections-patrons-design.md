# Sections & Patrons Design

## Goal

Turn `/app/operations/sections` into a calm, searchable school workbench for section leaders and administrators while preserving current APIs, permissions, audit behavior, and tenant boundaries.

## Users and jobs

- Admin/principal: create, assign a patron, enable/disable, and identify sections needing action.
- Patron: open their section, manage the learner register, record a session, and see kit status.
- School office: search sections by name/type/status and understand membership and resource attention without opening every row.

## Information architecture

The page has an overview strip, a filterable section register, and a focused section workbench. The workbench keeps the existing member, session, and kit capabilities but replaces UUID entry with a learner picker and raw staff selection with a staff picker.

Sections remain distinct from People, Academics, and Care. They reference canonical learner/staff records and do not create a second person store.

## UI contract

Use existing `@mandela/ui` components and ink-and-paper tokens. Remove old dense styling and hardcoded legacy palette classes from the touched screen. Provide explicit loading, empty, error, pending, and success states. Use touch-sized controls and visible keyboard focus. On mobile, filters wrap, rows remain readable, and the workbench becomes one column.

## Picker contract

- Learner member addition uses `FilteredLearnerSelect` with search, class, stream, selected-ID retention, and touch sizing.
- Patron assignment uses `FilteredStaffSelect` with search, role, department, selected-ID retention, and touch sizing.
- The page reads active learners with the existing `getLearners(5000)` API and passes only the fields needed by the picker.

## Scope boundaries

No migrations, API/RLS changes, individual session attendance API, Store/Events redesign, global picker migration, real learner data, or automated decisions.
