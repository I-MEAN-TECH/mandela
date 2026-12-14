# Sections & Patrons findings

- Current route is `/app/operations/sections`; backend already supports section rows, patron duties, members, sessions, kit, audit, and role checks.
- Current UI uses dense legacy cards, no search/type/status/attention filters, and raw compact inputs/selects.
- Patron assignment is a plain active-staff select; role/department fields are loaded but discarded before rendering.
- Member addition asks users to paste a learner UUID and includes a staff-name warning; this must become a learner picker.
- Current page only loads sections and staff. `getLearners(5000)` can provide the existing learner picker fields without an API change.
- Current session endpoint marks all members present by default; this pass will make the UI honest and will not invent individual attendance behavior.
- Store/Events integration remains linked/read-only and is out of scope.
