# Mandela AI skills and tools guide

**Prepared:** 17 December 2026
**Applies to:** implementation and verification work derived from the [module audit](MODULE-BY-MODULE-AUDIT-2026-12-17.md).
**Purpose:** help any coding AI do focused, consistent work with minimal repeated context.

## Read first

Before acting, read [`AGENTS.md`](../../AGENTS.md), [`PRODUCT-TARGET.md`](../PRODUCT-TARGET.md), [`DELIVERY-PHASES.md`](../DELIVERY-PHASES.md), [`PRODUCT-STATUS.md`](../PRODUCT-STATUS.md), then the relevant section of the [module audit](MODULE-BY-MODULE-AUDIT-2026-12-17.md). The repository instructions require serial work by one AI at a time; other AIs can review this guide or provide handoff notes, but must not write concurrently in the same checkout.

The project documents are the shared contract. Skills are task-specific checklists, not product authority. Follow the queue and existing architecture if a skill suggests a conflicting pattern. Do not load every skill: load the 1–3 relevant skills for the current slice, and read only the referenced sections that apply.

## Skill selection by work type

Names below are the skill identifiers. The skills are available in the current development environment; paths vary by AI tool and machine. If an AI cannot access one, it should say so, follow this guide and repository sources, and not claim it used the unavailable skill.

| Work slice | Load these skills | Use for |
| --- | --- | --- |
| Product requirements and workflow design | `product-manager-toolkit`; `product-design` | Turn an audited gap into one observable school job, acceptance criteria, and a minimal flow. Use official curriculum sources for curriculum facts; these skills are not curriculum authorities. |
| Web UI work | `antislop` + `antislop-ui`; `frontend-dev-guidelines` | Preserve Mandela’s design system, remove needless UI complexity, and keep page patterns consistent. Add `accessibility` only when the slice includes accessibility behavior or a UI audit. |
| Next.js / React performance | `vercel-react-best-practices`; `performance-engineer` | Apply when measured route, render, fetch, bundle, or interaction latency is part of the task. Avoid speculative memoization or unrelated rewrites. |
| API, authentication, tenant isolation, or sensitive data | `claude-red-audit`; `backend-security-coder` | Review trust boundaries, authorization, validation, secrets, auditability, and safe error behavior. Keep security checks defensive and local. |
| Schema, RLS, ledger, import, or finance integrity | `postgres-best-practices` or `database-design`; `claude-red-audit` when access/sensitive data is involved | Choose `postgres-best-practices` for PostgreSQL/RLS/query work and `database-design` for schema/relationship decisions. Use integer cents, transactions, idempotency, and audit patterns already required by `AGENTS.md`. |
| Regression test or behavior fix | `tdd` | Add one focused behavior test, demonstrate the failure, implement the smallest fix, and rerun relevant checks. Follow existing test conventions. |
| Completion review | `verification-before-completion`; optionally `review` | Run only checks that prove the changed behavior, record exact commands/results/limits, and do not call code complete based on typecheck alone. |

**Fast selection rule:** choose one primary skill for the current layer and at most two supporting skills. For example, a payment correction touching a route and SQL might use `claude-red-audit`, `postgres-best-practices`, and `tdd`; it does not need UI or curriculum skills.

## Tools that save time

Use the existing tools and package scripts before adding dependencies or building new harnesses.

| Tool | Focused use |
| --- | --- |
| `rg` / `rg --files` | Find routes, handlers, tests, and docs before opening files. Search exact action labels and API names when auditing buttons. |
| `git status --short` / `git diff -- <path>` | Establish the working baseline and inspect only the task’s changes. Preserve unrelated dirty files. |
| `pnpm` | Run the narrowest existing check for the touched layer; see the everyday commands in [`AGENTS.md`](../../AGENTS.md). Do not add a new tool for a check the repo already supports. |
| Agent Reach (`agent-reach`) | Read-only public GitHub search/read when repository discovery is useful. Run `agent-reach channels` first if action syntax is unclear; use `agent-reach github search "<specific query>" --limit 5` or `agent-reach github read <repo-or-URL>`. Record what was actually returned. Agent Reach searches content; it does not make a candidate skill trusted or install it for another AI. |
| Skills CLI / skills.sh | Discover a specific missing skill with `npx skills find "<specific task>"`; inspect source, scope, and maintenance before recommending or installing. Search results alone are not quality evidence. Prefer an already available skill over a duplicate install. |

For product or curriculum claims, cite official sources from the audit. Do not use skill listings, AI summaries, or GitHub search results as evidence of KICD/KNEC/Cambridge/IB policy.

## Discovery done for this guide

- Agent Reach GitHub search for `agent skills curriculum competency based education assessment school` returned no items.
- Agent Reach search for `agent skills web application security audit OWASP` returned two small, unverified repositories (0 GitHub stars in the returned metadata). Neither is recommended for installation.
- Agent Reach read the upstream [`vercel-labs/agent-skills`](https://github.com/vercel-labs/agent-skills) repository. It documents React/Next.js performance guidance and web design/accessibility review. The corresponding `vercel-react-best-practices` and `web-design-guidelines` skills are already in this environment’s available skill catalog, so no duplicate install was needed.
- If another AI does not have the React/Next.js skill, the discovered install identifier is `npx skills add vercel-labs/agent-skills@vercel-react-best-practices`. Install only when needed and inspect the fetched skill before applying it.
- A targeted skills.sh search for React/Next.js performance also surfaced the Vercel skill as a high-use result. Discovery is evidence of availability, not proof that a skill is safe or right for every task.
- No specialist skill for Kenyan CBC/CBE, Cambridge, or IB product policy was verified. Use official source links in the audit and keep curriculum-specific decisions explicit.

## Handoff checklist for every AI

1. Name the exact audit item and queue line being handled.
2. State the user-visible behavior and acceptance evidence before coding.
3. Load only the relevant 1–3 skills above; do not paste their full text into project docs or handoffs.
4. Respect existing module contracts, role grants, tenant/RLS boundaries, migration rules, and theme tokens.
5. Make the smallest vertical change. Keep migrations forward-only and avoid live learner/payment/message data or providers unless the active queue permits them.
6. Run the narrow relevant tests/checks and report exact command, result, and gaps. Do not claim browser, school, or curriculum verification that was not done.
7. Report changed files and commit/branch clearly. Wait for the active owner to integrate before another AI edits this checkout.

## Sources and limits

- Local installed skill catalog and skill instructions available in the development environment on 17 Dec 2026.
- Agent Reach: read-only GitHub searches and upstream repository read recorded above.
- Vercel skill discovery: [skills.sh listing](https://www.skills.sh/vercel-labs/agent-skills/vercel-react-best-practices) and [upstream repository](https://github.com/vercel-labs/agent-skills).

This guide is a routing index, not a copy of third-party skill content, security approval, test plan, or release sign-off. Recheck upstream instructions and project documentation when versions or the codebase change.
