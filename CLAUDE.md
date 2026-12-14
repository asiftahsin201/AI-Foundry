# AI Foundry Request and Pipeline Manager – Claude Code guide

Prototype built by Team H07 "Beta Build" (LSBU, CSI_6_ICT, CW2) for the LSBU
AI Foundry, **scoped to Students' Union (SU) staff** as the tutor asked for a
specific user group. SU staff submit automation and AI ideas from their team,
the AI Foundry triages and tracks them, and the benefits delivered are reported.
All wording, examples and test data should speak to SU teams (Advice Service,
Clubs and Societies, Volunteering, Elections, the SU shop and so on).

## Rules that always apply

1. **Test data only.** Never add real names, emails, student or staff data,
   advice cases, membership details, or real requests anywhere: code, seed data,
   screenshots, prompts. SU advice work is especially sensitive.
2. **Explain every change.** The whole team must be able to explain any part
   of this code at the assessment. After each change, give a short plain-English
   summary of what changed and why, and point out anything to test.
3. **Security lives in the database.** Row Level Security (RLS) in
   `supabase/migrations` decides who sees and changes what. Never rely on hiding
   buttons alone. Never use `SUPABASE_SERVICE_ROLE_KEY` in app code; it is only
   for `scripts/seed.ts`.
4. **Database changes go in a new migration file** (`0002_...sql`, `0003_...`).
   Never edit a migration that has already been run. Update `src/lib/types.ts`
   to match.
5. **Accessibility (WCAG 2.1 AA).** Every input has a visible `<label>`, hints
   use `aria-describedby`, errors use `role="alert"`, everything works by
   keyboard, touch targets are at least 44px (`.btn` already is).
6. **UK English** in all user-facing text. Plain, friendly wording for SU staff.
7. **Small commits linked to Jira.** One feature or fix per commit, message
   starting with the Jira key: `BB-27: add triage notes to queue`.
8. Run `npm run typecheck`, `npm run lint` and `npm run build` before saying
   a task is finished.

## Stack

- Next.js 15 (App Router, Server Components, Server Actions), TypeScript, Tailwind CSS v4
- Supabase: Postgres database, Auth (email + password demo accounts), RLS
- Hosting: Vercel (live link for the video and client UAT)
- **Demo mode:** with no Supabase URL/key (or `NEXT_PUBLIC_DEMO_MODE=true`) the
  app uses an in-memory copy of the seed data (`src/lib/data/demo.ts`) that
  mirrors the RLS and workflow rules. For local use and screenshots only.

## Commands

```bash
npm run dev        # local site at http://localhost:3000
npm test           # unit tests (node:test via tsx): workflow, scoring, benefits, intake, access, assistant
npm run seed       # create demo users + fictional data (needs .env.local)
npm run seed -- --reset   # wipe requests and re-seed
npm run typecheck
npm run lint
npm run build
```

`supabase/tests/rls_checks.sql` checks RLS and workflow rules in the Supabase
SQL Editor after seeding (changes no data; every row should say PASS).

## Project map

```
supabase/migrations/0001_initial_schema.sql  starter tables, triggers, RLS (do not edit)
supabase/migrations/0002_students_union.sql  SU teams (do not edit)
supabase/migrations/0003_workflow.sql        full workflow: statuses, settings tables, decisions,
                                             messages, notes, weighted scores, benefits v2, gates,
                                             notifications, audit log, RPCs, RLS for all of it
supabase/migrations/0004_security_hardening.sql  benefit totals as functions, fixed search_path,
                                             no function access for signed-out visitors
supabase/tests/rls_checks.sql                PASS/FAIL security checks for the SQL Editor
scripts/seed.ts                              demo accounts and test data (uses src/lib/seed-data.ts)
tests/*.test.ts                              unit tests (npm test)

src/lib/status.ts        the 14 statuses, default labels/help, groups, tones
src/lib/types.ts         roles, SU teams, frequencies, decisions, shared types
src/lib/workflow.ts      pure rules: transitions, gates, decision checks, weighted score, bands,
                         benefit totals, efficiency helper, intake validation, similarity
src/lib/seed-data.ts     fictional users + 15 requests, shared by seed.ts and demo mode
src/lib/data/repo.ts     the Repo interface every page uses
src/lib/data/supabase.ts Repo on Supabase (RLS does the security)
src/lib/data/demo.ts     Repo in memory (demo mode; mirrors the RLS)
src/lib/auth.ts          getProfile, getSettings, requireRole, homeFor, canViewAll, canManage, isPm
src/lib/dashboard.ts     counts and groupings for the dashboards
src/app/actions.ts       all Server Actions
src/app/(auth)/          login (design 01), signup
src/app/(app)/           signed-in layout: Sidebar + TopBar
  dashboard, my-requests, notifications, profile        requester pages
  requests/new (IntakeForm), requests/[id]/received     Digital Front Door
  requests/[id]          detail: timeline, reply, AssessmentForm, DecisionForm,
                         delivery (gates), notes, BenefitForm
  foundry/               dashboard, queue, pipeline, my-work, benefits (+ CSV export),
                         governance (panel), hackathon, settings (PM)
  assistant/             "Ask for help" page (AssistantChat), every role
  requests/new/IdeaCoach idea coach on the intake form
src/app/api/similar      duplicate hint for the intake form
src/app/api/assistant    help assistant + idea coach (signed-in only, never reads request data)
src/lib/assistant/       guide.ts (help text + fixed answers), safety.ts (personal-data block,
                         message checks, per-user limit), coach.ts (draft checklist + AI
                         instructions), gemini.ts (Gemini call by fetch, server only)
src/components/          Sidebar, TopBar, StatusBadge, Badge, Notice, Timeline, Field, Charts, ...
```

## Domain model

- **Roles** (`profiles.role`): `requester` (SU staff), `engineer`, `project_manager`,
  `panel` (read-only governance). The PM records decisions, scores, benefits and
  settings. Engineers see everything that is not sensitive, add notes, and move
  delivery stages on work allocated to them. Requesters see only their own.
  Nobody can change their own role (trigger `prevent_role_change`).
- **Sensitive requests**: visible only to the requester, the PM and the assigned
  engineer. `pipeline_overview()` counts them for others as "Confidential request".
- **Reference**: `AF-###`, generated from the id, kept for life.
- **Statuses** (text, checked; labels editable in `stages`): submitted,
  needs_details, assessing, declined, deferred, duplicate, redirected,
  advice_given, backlog (shown as "Accepted"), in_progress, business_testing,
  live, measuring, closed. Allowed moves: `is_allowed_transition()` in SQL and
  `TRANSITIONS` in `workflow.ts` (a unit test keeps them identical).
- **Decisions** go through `record_decision()` (PM only): a `decisions` row with a
  reason (required for all but accept) in the same transaction as the status
  change. Accept needs a saved score with the "simpler answer?" check.
  Needs details also posts a question; the requester replies with
  `reply_to_request()`, which returns it to submitted under the same reference.
- **Delivery moves** go through `move_request()`. Gates in the trigger
  `enforce_request_rules`: DPIA ticked before in_progress when personal or
  financial data is yes or not sure; a named business owner who has confirmed
  testing before live. Every change writes `status_history` and notifies the requester.
- **Scoring**: five criteria 1–5, weights in `criteria` (default ×1, ×2, ×1, ×1, ×2,
  max 35); `weighted_total` snapshotted by trigger; bands in `priority_bands`
  (High ≥ 28, Medium ≥ 18, else Low). Requesters never see scores.
- **Benefits**: category (`benefit_categories`), estimated|actual, unit
  hours_per_year|gbp_per_year|text (text has no amount), baseline/method, date.
  Functions `benefit_totals()` and `benefit_totals_by_team()` (called with
  `.rpc`) never mix estimated and actual and leave out duplicates. £/hour rate and waiting threshold are in `app_settings`.
- **Notifications** are in-app (`notifications`); reminders via `send_waiting_reminders()`.
- **Audit**: `audit_log` (PM reads) records changes to requests, scores, benefits,
  decisions and settings.

## Patterns to follow

- Pages are async Server Components. Start with `requireRole()` (or
  `requireRole(VIEW_ALL_ROLES)`), then use `getRepo()` from `@/lib/data`.
  Add new data access to the `Repo` interface and BOTH implementations.
- Rules belong in SQL first (RLS, triggers, RPCs). Mirror them in `workflow.ts`
  and `demo.ts` so demo mode and the forms behave the same.
- Forms post to Server Actions in `src/app/actions.ts`. Validate on the server,
  then `redirect()` back with `?error=` or `?ok=`; pages show them with `<Notice>`.
- Shared styles are in `src/app/globals.css` (`.card`, `.btn`, `.btn-secondary`,
  `.btn-quiet`, `.input`, `.label`, `.hint`, `.field-error`, `.page-title`,
  `.section-title`, `.link`, `.chip`). Reuse them.
- In Next.js 15, `params` and `searchParams` are Promises: `await` them.

## Definition of done (matches our Jira acceptance criteria)

- Acceptance criteria of the Jira story pass, tested by someone who did not write it.
- Result added to `docs/TEST_LOG.md`.
- `npm test`, typecheck, lint and build pass; works by keyboard; no real data.
- Committed with the Jira key and pushed; deployed preview checked on Vercel.

## Help assistant (optional AI)

- Turned on by `GEMINI_API_KEY` + `GEMINI_MODEL` (server-only env vars). Without
  them, or when a call fails or hits the free quota, it falls back to the fixed
  answers in `guide.ts` / the checklist in `coach.ts`.
- It only knows the guide (filtered by role: requesters don't get scoring rules)
  or the draft being typed. It never reads requests, scores or other database data.
- `safety.ts` blocks anything that looks like personal data before it is sent,
  checks every message in the conversation, and limits each user to 20 requests
  in 10 minutes. Keep these rules when changing the assistant.
