# @mandela/ui

Shared visual tokens and reusable components for Mandela web, mobile, and
desktop clients. Web is responsive: an office workbench on laptops and a
touch-first layout on phones.

## Files
```
frontend/packages/ui/
├─ tokens.css           # single source of visual truth (light + dark)
├─ tailwind.preset.ts   # Tailwind v4 preset: tokens -> utilities (web + NativeWind)
└─ src/
   ├─ theme.ts          # typed token constants for TS/mobile
   ├─ motion.ts         # Framer Motion / Reanimated presets
   ├─ RoleShell.tsx     # the 3-tap navigation shell per role
   └─ components/       # shadcn-style primitives (Button, Card, Money, StatusPill...)
```

## Shared conventions

- Use the package tokens and components instead of per-screen color or shape rules.
- Cards and KPI cards use the 16px `rounded` token. Buttons and inputs use the
  10px `rounded-sm` token; chips/status use their own compact shape.
- `Button` and `buttonClassName` provide the same action variants and sizes for
  buttons and links. Default controls are 48px high; compact sizes are reserved
  for dense desktop contexts.
- Keep one primary action per screen. Other actions use secondary or ghost
  variants.
- Respect contrast, keyboard focus, and reduced motion. Give each screen clear
  loading, empty, error, and success states.
- Use plain language, and format money through shared components.

`Card` and `KpiCard` share shape and surface tokens. `CardHead` is the shared
title/subtitle/action row. `Button` exposes the common action family; use
`buttonClassName` for navigation links that should look and behave like an
action. `SerifHeader` supplies the shared page heading pattern.

## Consuming apps MUST register the package as a Tailwind source

Tailwind v4's automatic content detection only scans the app's own tree.
Utilities used only inside `@mandela/ui` (e.g. `h-14`, `px-s6`, `inline-flex`)
are NOT generated unless the app declares:

```css
@source "../../packages/ui";   /* path relative to the app's globals.css */
```

Symptom if missing: buttons and chips collapse below their labels (no height,
no padding, no flex centering) while everything else looks fine.
