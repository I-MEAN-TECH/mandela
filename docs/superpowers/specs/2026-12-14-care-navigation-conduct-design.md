# Care navigation and Conduct & Welfare UI design

**Status:** Approved by owner on 14 December 2026
**Date:** 14 December 2026
**Queue:** Owner-directed Care module UI and navigation, `docs/DELIVERY-PHASES.md`

## Intent

A school should find learner wellbeing work under Care, without confusing it with the People directory. Staff still use the same canonical learner, guardian, and staff records. The first screen to modernize is Conduct & Welfare at the URL the owner supplied.

## Current state

- The top-level Care tab routes to `/app/people/conduct`.
- People also lists Conduct & Welfare at `/app/people/conduct`.
- Care children include Hostel, Infirmary, Conduct & Welfare, Houses, and Consent.
- The Conduct & Welfare page currently renders the conduct register, incident form, and counselling register together.
- Learner picker already supports class/stream filtering, but this page does not pass stream through to the component.

## Goals

1. Give Care a distinct navigation identity from People.
2. Move the canonical Conduct & Welfare URL to `/app/care/conduct`; keep the former URL as a redirect.
3. Separate the Conduct and Counselling tasks in the page UI so users can focus on the right workflow.
4. Use only current `@mandela/ui` tokens/components and existing business APIs.
5. Pass class and stream into learner selection on this screen and keep selection state stable when filters change.
6. Preserve role-specific counselling visibility and current authorization boundaries.
7. Make the page work for mouse, keyboard, and touch, with phone controls at least 48px high.

## Non-goals

- No new learner/staff records, duplicate data store, medical fields, conduct categories, or counselling workflow.
- No migrations, API changes, role grants, automatic learner decisions, or automated family messages.
- No redesign of Infirmary, Hostel, Houses, or Consent in this first pass.
- No global picker migration in this task. That is a separately queued follow-up.
- No theme-token changes, real learner data, live provider, production test, or pilot-readiness claim.

## Approaches considered

### A. Keep Conduct & Welfare under People

Leave the canonical route in People and make Care a separate group for boarding, health, houses, and consent. This is the smallest route change, but it keeps the user's current problem and leaves the Care tab without a clear wellbeing home.

### B. Make Care its own work area (recommended)

Care owns Conduct & Welfare, Infirmary, Hostel, Houses, and Consent workflows. People continues to own canonical identity and directory work. Conduct & Welfare moves to `/app/care/conduct`; the old route redirects. No person data is copied. This matches the existing top-level Care navigation and removes the duplicate People link.

**Selected direction:** B, approved by the owner on 14 December 2026, including the proposed Conduct and Counselling task tabs and the acceptance criteria in this document.

## Proposed screen

At `/app/care/conduct`, use one page with two clear work tabs:

- **Conduct:** register filters and results, then a clearly separated incident/merit entry action. Keep existing category, points, action, and notification behavior; do not widen its meaning.
- **Counselling:** show only the data the current principal/counsellor permissions allow. Keep restricted case content behind the existing API/RLS checks. Do not make sensitive content available to ordinary People roles.

Phone layout stacks controls and content in task order. Controls remain at least 48px high. Empty, loading, error, and success feedback use existing components and do not expose server details. The existing ink-and-paper palette and `@mandela/ui` components remain unchanged.

## Design read

Reading this as a school workbench for school leaders, conduct staff, and counsellors, using Mandela's existing ink-and-paper design language. Dials: **ENERGY 1 / RHYTHM 2 / MOTION 1**. Calm hierarchy supports sensitive records; a small number of distinct task sections separates conduct from counselling; motion is limited to existing interaction feedback.

## Privacy and safety

- Synthetic data only for tests and browser checks.
- Preserve current API/RLS as the authority for confidential case data.
- Do not infer severity, recommend discipline, or automate decisions.
- Do not add automatic messages to parents or guardians.
- Report any role-access mismatch as blocked; do not weaken permissions to make UI tests pass.

## Acceptance evidence

- Navigation tests prove Care reaches the new Care route, People no longer duplicates Conduct & Welfare, and `/app/people/conduct` redirects.
- Focused regression tests cover tab selection, role-gated counselling rendering, and class/stream filter inputs.
- Web typecheck and `pnpm check:theme` pass.
- Synthetic authenticated browser evidence covers empty/loading/error/success states, keyboard operation, form selections, and 320px, 390px, and 1440px widths.
- No horizontal overflow, hidden navigation, or controls below the 48px project target.
- No real learner data or live provider is used.

**Known validation blocker:** the isolated browser currently redirects the supplied local URL to `/login`. A synthetic authenticated local session is needed before browser acceptance can pass.
