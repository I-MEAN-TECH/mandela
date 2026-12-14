# Operations module findings

- `/app/operations` was absent from `NAV_CHILDREN_RAW.Operations`; the shared `SubChips` matcher therefore returned no Operations child bar on the landing route.
- Existing Operations registry had six children: sections, events, rosters, facilities, transport, archive.
- Landing page only linked Library, Media consent, and Document vault, so it did not match the Operations nav model.
- Hostel allocation and exeat forms used plain learner selects and page data dropped class/stream. They now use `FilteredLearnerSelect` with `getLearners(5000)`.
- Duty Rosters used a plain staff select and page data dropped role/department/classes. It now uses `FilteredStaffSelect` with touch-sized search, role, and department controls.
- Existing global navigation test has an unrelated People/Alumni icon collision; Operations-specific assertions pass in the output before the unrelated failure.
- Authenticated browser acceptance is not yet available in this session; do not claim it passed.
