# AGENTS.md — Mandela AI Operating Rules

Every AI contributor must read [`docs/AI/README.md`](docs/AI/README.md) after this file before planning or editing. It is the collaboration and architecture entrypoint; this file and the product authority documents below still control scope.

## Product authority and scope (read before making a plan)

Use these documents in this order:

1. The user's current instructions and this file.
2. `docs/PRODUCT-TARGET.md` — target school, product promise, sales motion, and explicit deferrals.
3. `docs/DELIVERY-PHASES.md` — **the only active delivery queue**.
4. `docs/PRODUCT-STATUS.md` — current capability and verification evidence.
5. Technical/design references such as `docs/MODULES.md`, `docs/FORM-NAV-STANDARDS.md`, `docs/SIMPLICITY.md`, `docs/ADMIN-BLUEPRINT.md`, and `docs/PLATFORM-PLAN.md` only within their stated technical scope.

`docs/DEV-PHASES.md`, `docs/BUILD-PHASES.md`, and `docs/MASTER-CHECKLIST.md` are retired pointers. Older strategy, platform, system-overview, and module documents may contain historical claims or aspirational designs. Their `[x]`, “live”, “complete”, pricing, competitor, and launch statements are not current proof. Do not revive their old scope or queue. When documents conflict, the product target and active queue win for intent/sequencing; current code and fresh verification win for implementation status.

Plans under `docs/superpowers/plans/`, specs under `docs/superpowers/specs/`, and dated `.planning/` folders are records of earlier tasks. They are not active instructions unless `DELIVERY-PHASES.md` explicitly links to a current item there.

### AI work contract

- Before implementation, read the product target, delivery queue, product status, and relevant technical docs. Use only the relevant skills from the installed skill libraries; do not load unrelated skills just to claim that “all skills” were used.
- Use one AI model for repository work, executing tasks serially on `main`. Do not delegate work to other models or agents or create task-specific branches. Preserve existing branch refs with unique commits until their work is reviewed and safely reconciled; do not delete another checkout or its local artifacts.
- Do not add a feature because it appears in an old roadmap, schema, mock, README, or prompt. Every code change must first be a specific line in `docs/DELIVERY-PHASES.md`, with a user/problem, expected outcome, acceptance evidence, and scope tradeoff.
- Work only on the active phase and its gate. Do not skip a failed gate, silently broaden the pilot, or advance a phase because a date is near. Report the blocker and update the queue with the owner’s decision.
- The first customer range in `PRODUCT-TARGET.md` is a hypothesis. Do not turn it into market fact. Pricing, conversion, collection uplift, testimonials, school counts, legal compliance, security, uptime, or integration claims require current evidence.
- Treat code existence as “implemented”, not “verified”. A migration, endpoint, test fixture, old gate note, or local mock is not production behavior. Record the exact commit, command or user flow, environment, date, result, and limitation in `PRODUCT-STATUS.md` before claiming a gate passed.
- Never load real learner data until the relevant phase gates allow it. Minimize children’s data, follow least privilege, preserve audit evidence, and get qualified Kenya privacy/legal review where required.
- Do not create or automate decisions about a learner, parent, payment, staff member, or school without an explicit product decision, safe human review, and a queued acceptance gate.
- Public copy must match `PRODUCT-STATUS.md`. Do not publish placeholders or aspirational features as available. Keep existing `@mandela/ui` tokens and theme contract; visual changes do not authorize theme changes.
- Responsive web work must provide a desktop workbench and a touch-first phone layout, preserve all navigation access at narrow widths, keep important controls at least 48px high, account for safe areas, and never rely on hover. Do not imply that the responsive site is a native app.
- Keep unrelated dirty and untracked files untouched. Report existing user changes separately from yours.

## Skills policy (always on)

Every agent working in this repo checks and follows the relevant installed
skills before writing code, plans, copy, or migrations. Skills are not optional
garnish; select skills by task type from the routing table below. Library counts
and contents change, so do not rely on the historical counts in this file.

## Skill libraries on this machine

| Library | Location | Size | How to use |
|---|---|---|---|
| Global skills | `~/.agents/skills/` | 42 | installed for all agents |
| Project skills | `.agents/skills/` | 37 | committed to the repo workflow |
| **Antigravity library** | `C:\Users\lewis\Desktop\antigravity-skills-repo\skills\` | **1,462** | curated copy lives in project; pull more with `fs.cpSync(src/<skill>, .agents/skills/<skill>, {recursive:true})` — every skill there has a SKILL.md |

Curated from the library into the project (2026-09-25): expo-api-routes,
expo-cicd-workflows, expo-deployment, expo-dev-client, expo-tailwind-setup,
upgrading-expo, react-native-architecture, nestjs-expert,
postgres-best-practices, postgresql-optimization, progressive-web-app,
whatsapp-cloud-api, payment-integration, saas-multi-tenant, i18n-localization,
schema-markup, seo-technical, web-performance-optimization, k6-load-testing,
zod-validation-expert.

## Always-on core (every task, no exceptions)

| Skill | Why |
|---|---|
| `ponytail` | Lazy-senior-dev efficiency ladder before any code: reuse > stdlib > installed dep > minimal new code. Fix root causes, not symptoms. |
| `caveman` | Terse, substance-only replies; loaded every session and applied whenever the user wants brevity or tokens are burning. |
| `verification-before-completion` | Never claim done without running the gates (typecheck, RLS, browser pass). |
| `planning-with-files` | Any task needing 5+ tool calls: keep the plan on disk, survive context loss. |

## Routing table (pick by task type)

| Task | Skills to load |
|---|---|
| Internet research / URLs / platforms | `agent-reach` (Exa + Jina via mcporter; doctor first for socials) |
| New feature design, UX flows | `schoolhouse-ui`, `brainstorming`, `product-design`, `frontend-design`, `high-end-visual-design`, `design-taste-frontend`, `antigravity-design-expert`, `kpi-dashboard-design` |
| UI implementation (web) | `schoolhouse-ui`, `frontend-developer`, `frontend-dev-guidelines`, `nextjs-app-router-patterns`, `vercel-react-best-practices`, `web-design-guidelines`, `accessibility`, `baseline-ui`, `react-ui-patterns`, `fixing-motion-performance` |
| Brand website copy / SEO | `copywriting`, `seo-audit` |
| Next.js / React architecture | `vercel-composition-patterns`, `nextjs-app-router-patterns` |
| Mobile app (deferred; only if reprioritized) | `mobile-design`, `vercel-react-native-skills` + Expo cluster: `expo-dev-client`, `expo-tailwind-setup`, `expo-deployment`, `expo-cicd-workflows`, `expo-api-routes`, `upgrading-expo`, `react-native-architecture` |
| Backend API work (NestJS) | `nodejs-backend-patterns`, `nestjs-expert`, `zod-validation-expert` |
| Database work (migrations, indexes, RLS) | `database-design`, `supabase-postgres-best-practices`, `postgres-best-practices`, `postgresql-optimization` |
| PWA work | `progressive-web-app`, `web-performance-optimization` |
| WhatsApp/messaging & money flows | `whatsapp-cloud-api`, `payment-integration` |
| Multi-tenancy & auth design | `saas-multi-tenant`, `security-auditor` |
| Site i18n (EN/SW) & SEO schema | `i18n-localization`, `schema-markup`, `seo-technical` |
| Auth, permissions, security review | `security-auditor`, `requesting-code-review` |
| Performance work | `performance-engineer`, `performance`, `k6-load-testing` |
| Tests / debugging | `tdd`, `test-driven-development`, `systematic-debugging` |
| Plans & specs | `writing-plans`, `executing-plans` (only active queue: `docs/DELIVERY-PHASES.md`) |
| Design-system extraction / image-to-code | `extract-design-system`, `image-to-code` |
| Extending the agent itself | `skill-creator`, `mcp-builder`, `find-skills` (install new skills with `npx skills add <pkg> -y`) |
| Redesigning existing screens | `schoolhouse-ui`, `redesign-existing-projects`, `ux-audit`, `kpi-dashboard-design` |
| Video (🔮 future marketing) | `remotion-best-practices` |

## Rules

1. **SKILL.md is law** for how work is done. For product intent, scope, current
   sequencing, and evidence, use the authority order at the top of this file.
   `docs/SIMPLICITY.md` and `docs/FORM-NAV-STANDARDS.md` remain UI constraints;
   older product and phase documents are references only. If a project
   requirement conflicts with a skill, follow the user's requirement and flag
   any unresolved product or technical conflict.
2. When several skills match, load them all — they compose (e.g. `ponytail` +
   `database-design` + `supabase-postgres-best-practices` for a migration task).
3. Nothing gets built that isn't a line in `docs/DELIVERY-PHASES.md` (or the line is
   added first).
4. Missing a skill for a recurring need? Two sources: `find-skills`
   (`npx skills add <pkg> -y`) or browse the **Antigravity library**
   (`C:\Users\lewis\Desktop\antigravity-skills-repo\skills\`, 1,462 skills —
   list the dir, pick by name, copy into `.agents/skills/`). Then record it in
   this file's routing table.
5. `theme never changes`: all UI work uses `@mandela/ui` tokens/components only.
