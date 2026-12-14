# Care Navigation and Conduct & Welfare Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Give Care its own Conduct & Welfare route and modernize that work screen without changing APIs, access grants, or the shared person records.

**Architecture:** Keep the existing App Router server page as the authorization and data-loading boundary, relocate the Conduct client into `app/care/conduct`, and retain the old People URL as a redirect. Keep behavior in the existing client actions; split Conduct and Counselling into separate tab panels and pass the learner's class and stream into the shared filtered picker.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, `@mandela/ui`, `tsx` tests.

**Spec:** `docs/superpowers/specs/2026-12-14-care-navigation-conduct-design.md`

## Global Constraints

- Only the queued Care navigation and Conduct & Welfare item is in scope; the cross-module picker audit remains separate.
- Use the existing `@mandela/ui` theme and components; do not change theme tokens.
- Preserve the current API, role permissions, counselling privacy, notifications, and learner records.
- No migrations, production data, real learner data, provider calls, automated decisions, or new family messages.
- Touch controls on this page, including picker search and filters, must be at least 48px high.
- Authenticated browser cases require a synthetic local session; if unavailable, report them blocked.

## Review Focus

1. Counselling content must remain hidden when `canOpen` is false; only currently permitted aggregate data may render. Pin the count-only case in a regression test.
2. Changing class, stream, or search filters must not silently discard the selected learner. Pin filtered results and selected-option retention in picker tests.
3. An API rejection while loading must be visible and recoverable, without exposing internal error details. Pin the error-state model and retry path.
4. The former People URL must not render the client page or trigger its data reads; it must redirect to the canonical Care URL. Verify the App Router build and route implementation.
5. The Conduct and Counselling panels must be distinct, keyboard-operable tabs, with the Conduct task available by default. Verify rendered tab semantics in focused UI tests; browser interaction remains a separate acceptance check.

---

### Task 1: Care route ownership and compatibility

**Files:**
- Modify: `frontend/apps/web/src/app/app/navModules.test.ts`
- Modify: `frontend/apps/web/src/app/app/navModules.tsx`
- Create: `frontend/apps/web/src/app/app/care/conduct/page.tsx`
- Modify: `frontend/apps/web/src/app/app/people/conduct/page.tsx`
- Move: `frontend/apps/web/src/app/app/people/conduct/ConductClient.tsx` to `frontend/apps/web/src/app/app/care/conduct/ConductClient.tsx`

**Interfaces:**
- Care top-level navigation resolves to `/app/care/conduct`.
- `NAV_CHILDREN.Care` owns Conduct & Welfare; `NAV_CHILDREN.People` does not list it.
- `/app/people/conduct` redirects to `/app/care/conduct` before loading session data.
- The new Care server page keeps the existing staff-role authorization and API data-loading boundary.

- [ ] **Step 1: Add failing navigation assertions** in `navModules.test.ts`: Care resolves to `/app/care/conduct`; Care owns Conduct & Welfare at that path; People has no Conduct & Welfare child.
- [ ] **Step 2: Run the navigation test and confirm the new assertions fail** because Care still resolves to the People route and People still lists Conduct. The baseline navigation test also reports an unrelated existing People/Alumni icon collision; do not change it as part of this Care task.

Run: `pnpm --filter @mandela/web test:navigation`
Expected: new Care route/ownership assertions fail; record the pre-existing Alumni icon assertion separately.

- [ ] **Step 3: Update the route ownership** in `navModules.tsx` and add the Care App Router page. Move the current `ConductClient.tsx` into the Care route folder. Change the People page to an immediate `redirect('/app/care/conduct')`, before any session or learner fetch.
- [ ] **Step 4: Run route and compile checks.**

Run: `pnpm --filter @mandela/web test:navigation` and `pnpm --filter @mandela/web typecheck`.
Expected: Care route/ownership assertions pass; typecheck exits 0. The known baseline Alumni icon assertion may remain red and must be reported without broadening scope.

---

### Task 2: Care learner picker support

**Files:**
- Modify: `frontend/apps/web/src/components/FilteredLearnerSelect.tsx`
- Create: `frontend/apps/web/src/components/FilteredLearnerSelect.test.tsx`
- Modify: `frontend/apps/web/src/app/app/care/conduct/page.tsx`
- Modify: `frontend/apps/web/src/app/app/care/conduct/ConductClient.tsx`
- Modify: `frontend/apps/web/package.json`

**Interfaces:**
- Conduct learner options carry `{ id, name, class, stream }` from the existing learner response.
- The shared picker gains an opt-in touch-sized presentation for this Care page; default sizing for unrelated forms does not change.
- The selected learner remains represented in the selection control when active filters hide it from the remaining results.

- [ ] **Step 1: Add failing picker tests** for search/class/stream composition, selected-option retention after filters narrow, and touch-sized controls on the opt-in variant. Use synthetic learner fixtures only.
- [ ] **Step 2: Run the new picker test and confirm it fails** because there is no touch-sized option and the selected learner is omitted from narrowed options.

Run: `pnpm --filter @mandela/web test:filtered-learner-select`
Expected: FAIL on the missing retained option and touch-sized control contract.

- [ ] **Step 3: Implement the opt-in picker sizing and selected-option retention** in `FilteredLearnerSelect.tsx`; leave default styles unchanged. Pass `stream` to the Conduct and Counselling learner selection from the Care page/client.
- [ ] **Step 4: Run the focused picker test.**

Run: `pnpm --filter @mandela/web test:filtered-learner-select`
Expected: all picker assertions pass.

---

### Task 3: Separate and modernize Conduct and Counselling tasks

**Files:**
- Modify: `frontend/apps/web/src/app/app/care/conduct/ConductClient.tsx`
- Create: `frontend/apps/web/src/app/app/care/conduct/ConductClient.test.tsx`
- Modify: `frontend/apps/web/package.json`

**Interfaces:**
- Conduct and Counselling are separate accessible tabs; Conduct is selected initially.
- Existing Conduct and Counselling actions and payloads remain unchanged.
- Counselling details render only when the existing response permits them; unauthorized state may show only the aggregate counts and existing access explanation.
- Loading, empty, and error states are distinct. Failed loads show a user-safe retry action.

- [ ] **Step 1: Add failing focused tests** for initial tab semantics, separate panel content, and count-only counselling rendering when `canOpen` is false.
- [ ] **Step 2: Run the client test and confirm it fails** against the current combined page.

Run: `pnpm --filter @mandela/web test:care-conduct`
Expected: FAIL because the two tasks are not separate tabs and the initial panel contract is absent.

- [ ] **Step 3: Refactor the client** into distinct Conduct and Counselling tabs, preserving the current mutation actions and access rules. Add accessible page-level loading/error/retry states. Use the current theme and UI components, remove the legacy ad hoc palette, and ensure visible controls in both panels are at least 48px high.
- [ ] **Step 4: Run focused UI tests and project checks.**

Run: `pnpm --filter @mandela/web test:care-conduct && pnpm --filter @mandela/web typecheck && pnpm check:theme`
Expected: focused tests pass; typecheck and theme check exit 0.

- [ ] **Step 5: Run production build and diff checks.**

Run: `pnpm --filter @mandela/web build && git diff --check`
Expected: build succeeds; diff check exits 0.

- [ ] **Step 6: Attempt synthetic authenticated browser acceptance** for both tabs, counsellor and restricted roles, empty/loading/error/success cases, keyboard use, class/stream filtering, and widths 320px, 390px, and 1440px. Use no real learner data. If no synthetic session is available, record those scenarios as blocked, not passed.

- [ ] **Step 7: Review the final diff and update `docs/PRODUCT-STATUS.md` only with fresh evidence.** Record command, commit, local environment, date, results, and browser blockers. Do not claim a Care feature or Phase 0/1 gate is production-verified.
