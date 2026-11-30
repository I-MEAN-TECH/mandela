# Admin Academics/Operations Redesign — Antigravity Lane

**Branch:** `codex/mandela-admin-academics`
**Base commit:** `ea376ed` (from `codex/mandela-admin-dashboard` checkpoint)
**Queue item:** "Redesign the Admin dashboard end to end" — Academics/Operations lane
**Date:** 30 November 2026

## Assigned scope

Admin-facing routes selected for interface review. This scope is not a pilot-readiness claim:
- `/app/academics` — hub page
- `/app/academics/attendance` — oversight (read-only, admin/principal)
- `/app/academics/curriculum` — setup toggles (admin/principal)
- `/app/academics/exams` — coverage + approval queue + report card generation
- `/app/academics/timetable` — grid view
- `/app/operations` — hub page
- `/app/operations/consent` — consent desk
- `/app/operations/library` — library desk (linked from Operations hub)
- `/app/operations/vault` — doc vault

Additional operations routes (sections, events, facilities, transport, hostel,
houses, infirmary, mess, rosters, store, security, archive) were left unchanged.
Their existence in the codebase does not establish pilot scope or readiness.

## NOT touching

- `web.controller.ts`, `queries.ts`, `api.ts` (shared files, Codex owns)
- `@mandela/ui` package (Codex owns)
- `frontend/apps/web/src/app/app/page.tsx` (home, Codex)
- migrations
- money routes
- people/directory routes (Freebuf)
- `DELIVERY-PHASES.md`, `PRODUCT-STATUS.md`, `README.md`

## Issues found in current code

1. **Academics hub** (`academics/page.tsx`):
   - Mixes Library into academics (Library lives in `/app/operations/library`)
   - `border-paper-200` token used inconsistently vs dashboard branch's `border-border`
   - No loading/error state on the hub itself (server page, OK)
   - Card description text is long and jargon-heavy

2. **Operations hub** (`operations/page.tsx`):
   - `text-text`, `text-muted`, `text-primary` — these tokens must match the dashboard branch conventions
   - `border-border`, `hover:border-fg/30` — needs to match Codex's `border-border bg-surface` pattern
   - The initial rewrite called consent, library, and vault "pilot-ready" without readiness evidence
   - It showed inactive specialist modules as a feature catalogue, contrary to the minimal-navigation target
   - Hub links should match the role allowlists enforced by each destination route
   - Uses `AppLiveBar` missing a `crumb` (operations hub lacks school breadcrumb)

3. **Attendance oversight** (`academics/attendance/page.tsx`):
   - Already well-structured, uses `KpiCard`, `Card`, `CardHead`
   - Layout is good; needs token alignment with dashboard branch's updated `KpiCard` (adds `icon` prop)
   - No explicit "no marks yet" state at the page level (handled per-card, OK)
   - `AppLiveBar` imported but rendered only in `actions` prop — correct

4. **Curriculum setup** (`academics/curriculum/page.tsx`):
   - `KpiCard` calls don't use new `icon` prop from dashboard branch
   - Otherwise well-structured

5. **Exams** (`academics/exams/page.tsx`):
   - Uses `TwinLinks` for KEMIS/coverage link duality — verify component exists
   - `KpiCard` calls need `icon` prop update

## Implementation plan

### Step 1: Align hub pages with dashboard token contract
- academics/page.tsx: fix token classes, remove Library from academics hub (it's an operations route),
  tighten descriptions, add role guard matching convention
- operations/page.tsx: fix token classes, add school crumb, show only role-accessible routes

### Step 2: Add `icon` props to KpiCard calls on academics sub-pages
- attendance, curriculum, exams pages: add meaningful icons from lucide-react

### Step 3: Tighten exams and attendance layout for phone
- Browser review of attendance trend bars, class compare, and approval queue remains outstanding.

### Step 4: Operations detail surfaces
- Consent and Library detail pages were not changed in this branch; they still need a separate UI review.

### Step 5: typecheck, verify no shared file touched, commit

## Acceptance evidence to gather

- `pnpm --filter @mandela/web build` → 0 errors
- `pnpm --filter @mandela/web typecheck` or `pnpm --filter @mandela/api typecheck`
- Synthetic visual check at 320px, 390px, 1440px
- Authenticated role check: admin/principal access; Counter/Driver links hidden where route guards redirect
- No shared files (`web.controller.ts`, `queries.ts`, `api.ts`, `@mandela/ui`) modified

## Codex integration review

- **Remote branch:** `codex/mandela-admin-academics`, base `ea376ed`, head `9dcdf8a`.
- **Reviewed files:** five Academics/Operations route pages and this plan.
- **Accepted:** shared-token alignment, concise copy, KPI icon consistency, moving the Library door to Operations, and the school breadcrumb on Operations.
- **Corrected before integration:** Operations no longer calls routes "pilot-ready" or shows inactive specialist modules as a feature catalogue. Both hubs hide links that the destination route rejects, including Counter/Driver for Exams; route guards remain authoritative.
- **Backend/API/database impact:** none. Existing API behavior was not changed or represented as redesigned; route guards were inspected to align hub links.
- **Verification on the integration checkout, 30 Nov 2026:** `pnpm --filter @mandela/web typecheck`, `pnpm --filter @mandela/web build` (86 routes), `pnpm check:theme` (276 files), and `pnpm --filter @mandela/web test:navigation` passed. Browser visual and authenticated role checks are outstanding because local web/API services were not running. The Admin queue item remains open.
