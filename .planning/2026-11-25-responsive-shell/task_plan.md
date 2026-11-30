# Responsive app shell work log

## Goal
Make Mandela's responsive web shell feel like a workbench on computers and a touch-first app in phone browsers, without changing roles, routes, or the theme.

## Steps
1. Inspect shell, role nav, route mapping, tokens, and product constraints. Status: complete.
2. Record the responsive contract and a bounded shell change in canonical docs. Status: complete.
3. Implement phone bottom nav + More menu; preserve desktop sidebar. Status: complete.
4. Run typecheck/theme checks; inspect route coverage and diff; record limitations. Status: complete (visual browser/device check remains open).

## Mobile design checkpoint
- Platform: responsive website in mobile browsers; no native apps.
- Framework: existing Next.js App Router.
- Apply: 48px touch targets, safe-area padding, all destinations discoverable.
- Avoid: narrow desktop rail, hover-only actions, hidden routes, tiny overloaded tabs.
- Offline: do not expand claims beyond the current attendance outbox.
