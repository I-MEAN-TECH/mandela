# Responsive app shell

## Intent

Make Mandela feel like a school office workbench on laptop/desktop and a focused, touch-first app in a phone browser. This is one responsive web experience, not a native-app promise.

## What the current code does

`AppShell` contains a persistent 240px desktop sidebar, but below the `md` breakpoint it keeps a 68px vertical icon rail. Source comments describe mobile bottom tabs that are not rendered. At narrow widths this rail consumes useful workspace width and leaves section labels and nested routes hard to discover.

## Goals

- Retain the labeled, persistent role sidebar from `md` upward.
- On smaller viewports, remove the side rail and render a fixed bottom bar with up to the first four role-defined sections plus a More control.
- More exposes every configured top-level section and each configured child route; no nav item is lost on phones.
- Keep the app page title and account access in the top bar; hide low-priority view-density controls on small screens if needed.
- Reserve bottom content space and use safe-area padding so actions are not obscured by the nav or phone home indicator.
- Keep every touch target at least 48px high, show keyboard focus, identify the active route, and provide a button-based alternative to any gesture.
- Keep the current theme, role ordering, href resolver, and all desktop navigation behavior.

## Non-goals

- No route, role policy, backend, or data changes.
- No native app shell, swipe navigation, global theme change, or mobile-only feature set.
- No redesign of every module’s content in this shell slice.

## Approaches considered

1. **Scale the desktop rail down further.** Rejected: it keeps a desktop pattern on a phone and hides labels.
2. **Show every section as a bottom tab.** Rejected: it overloads the narrow bar for admin/lead roles and makes targets too small.
3. **Adaptive navigation (chosen).** Keep the full desktop sidebar; on phones show four role-ordered quick sections and a More disclosure with all sections and children. This preserves access without overcrowding the tab bar.

## Sketch

```text
Laptop:  [role sidebar] [page title · search · alerts · account]
         [                       full work area               ]

Phone:   [school/app title                     alerts account]
         [page content, single column, scrolls above bar       ]
         [Today] [People] [Money] [Academics] [More]
                                  More opens a labeled scrollable menu
```

## Decisions

- Use existing configured `tabs` in their configured order; only the first four receive persistent phone shortcuts.
- Include every configured tab and its `NAV_CHILDREN` inside More.
- Use ordinary links and a button to open/close More; no gesture-only navigation.
- Use existing `@mandela/ui`/theme tokens and semantic colors; no new palette.

## Acceptance

- At phone widths, no desktop rail is visible; at desktop widths, the existing sidebar and nav are unchanged.
- Up to four quick links plus More are present on phone; all section and child links can be reached through More.
- Phone nav targets are at least 48px high and the bar respects the safe area.
- Page content can scroll fully above the bar; the shell has no horizontal overflow at 320px.
- Active location is exposed with `aria-current`; More has an accessible label and expanded state; Escape and route navigation close it.
- Top-level page heading, bell, and profile control remain reachable on a phone.

## Mobile design checkpoint

- **Platform:** responsive web in mobile browsers (Android/iOS); native apps are deferred.
- **Framework:** existing Next.js App Router and React client shell.
- **Files read:** `AppShell.tsx`, `NavPill.tsx`, `navModules.tsx`, `SerifHeader.tsx`, `tokens.css`, mobile-design skill; no new data/API files.
- **Principles:** preserve labeled routes; primary navigation is thumb-sized; safe-area and content clearance are explicit.
- **Avoid:** desktop icon rail, hover-only interactions, four-plus tiny tabs, gesture-only access, hidden routes.
- **Offline:** retain existing outbox behavior unchanged; do not imply whole-app offline support.
