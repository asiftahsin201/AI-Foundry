# AI Foundry: Claude Code prompts, version 2

This version follows the client answers and the final problem statement.

## Set-up

1. Unzip `ai-foundry-starter.zip` (Next.js + Supabase) and open it in VS Code.
2. Copy this pack's `docs/` folder into the project root, merging it with the existing `docs/`. You should then have:
   - `docs/REQUIREMENTS.md`, the spec Claude Code builds from
   - `docs/design/*.png`, the Figma screens
   - `docs/client/`, the client answers PDFs and the final problem statement
3. Start Claude Code in the project folder by typing `claude` in the terminal.
4. Paste **Prompt 0** first. Then paste one phase at a time. Before moving on, make sure each phase builds, click through it yourself, and commit it.
5. Make sure the team understands and can explain every change. The handbook requires every member to be able to explain the code.

If you're short of time, Phases 1–6 deliver the client's priority 1, the core journey, and Phase 7 delivers priority 2, benefits. Phase 8 is optional.

---

## Prompt 0: context (paste first)

```
You are helping LSBU team H07 "Beta Build" (module CSI_6_ICT) build a working prototype of the AI Foundry project management interface for Students' Union staff.

Before changing anything, read: CLAUDE.md, README.md, docs/REQUIREMENTS.md (the source of truth — it cites the client's answers), docs/BUILD_PLAN.md, docs/TEST_LOG.md, everything in supabase/migrations/ and src/. Open every image in docs/design/ — they are the Figma prototype and the visual reference. The PDFs in docs/client/ are the client's own answers if you need the original wording.

Stack (keep it): Next.js 15 App Router, React 19, TypeScript, Tailwind v4, Supabase (Postgres, Auth, Row Level Security) via @supabase/ssr. Server actions live in src/app/actions.ts.

Rules:
- Build in phases; I will paste one phase at a time. For each: short plan, make the changes, run `npm run lint`, `npx tsc --noEmit` and `npm run build`, fix every error, then tell me exactly what to click to test it and suggest a commit message.
- Database changes go in NEW migration files only (0003_…, 0004_…). Never edit 0001 or 0002. RLS stays on for every table, with policies for every new table.
- Test data only, fictional Students' Union examples, @aifoundry.test emails. Update scripts/seed.ts when the schema changes.
- After each phase, add the tests you ran to docs/TEST_LOG.md (next T-number, requirement, steps, expected, actual, pass/fail, date) and mark them "run by Claude Code — team to re-run and confirm".
- Where REQUIREMENTS.md says [team decision, confirm], implement the stated default and make it configurable.
- No new libraries without asking me first and explaining why.
- Ask before doing anything you are unsure about.

Reply with: what already exists, a gap list against docs/REQUIREMENTS.md, and your phase plan. Do not write code yet.
```

---

## Phase 1: data model for the agreed workflow

```
Phase 1. Implement REQUIREMENTS.md §3, §4, §5, §6 at the database level in a new migration:
- Statuses: submitted, needs_details, assessing, declined, deferred, duplicate, redirected, advice_given, backlog, in_progress, business_testing, live, measuring, closed. Map old values from 0001 safely.
- requests: reference AF-### (generated, stable), the intake fields in §4, personal_data and financial_data flags, sensitive flag, category (set by the Foundry), source (front_door | hackathon), business_owner name, business_owner_tested boolean, dpia_completed boolean, engineer_id, duplicate_of (reference), redirected_to, deferred_until.
- decisions table: request, decision, reason (required), decided_by, decided_at.
- request_messages table: request, author, body, created_at (for needs_details).
- triage_scores: keep the five criteria; add rationale and simpler_answer_checked; weighted total computed from a settings table.
- settings tables: criteria weights, priority bands, benefit categories, stage labels, waiting threshold days, £-per-hour assumption. Only project_manager can edit.
- benefits: type estimated|actual, unit hours_per_year|gbp_per_year|text, amount, baseline_method, recorded_at; views for rolling totals that never mix estimated and actual and exclude duplicates.
- RLS exactly as REQUIREMENTS.md §2, including sensitive requests.
- A database rule or check that blocks: live without business owner + tested; in_progress when personal/financial data is flagged and dpia_completed is false; declined/deferred/duplicate/redirected without a reason.
Seed 12–15 fictional SU opportunities spread across every stage, team and benefit category. Then lint, typecheck, build, and tell me how to verify RLS as each role.
```

## Phase 2: look and feel, app shell and sign-in

```
Phase 2. Match docs/design/ (REQUIREMENTS.md §8):
- Theme tokens in globals.css (Tailwind v4 @theme), Inter font, reusable components in src/components/ (Sidebar, TopBar, StatusBadge with text label, OverviewTile, RequestRow, Card, Timeline, Button, Field, ScoreSlider).
- Layouts: staff (Dashboard, My requests, My profile, + New request) and Foundry (Review queue, Pipeline, Benefits, Settings for project_manager; panel sees Pipeline summary and Benefits only).
- Route protection by role; correct workspace after login.
- Login screen as in 01-login.png with "Create a staff account" (requester sign-up with name, employee ID, SU team) and demo buttons for each role.
- Status labels in plain words from one place (src/lib/status.ts).
Lint, typecheck, build, test steps.
```

## Phase 3: intake (the Digital Front Door)

```
Phase 3. REQUIREMENTS.md §4:
- Short intake form with the listed fields and plain-English labels/help text; server-side validation with clear inline errors; SU team defaults to the user's team.
- Duplicate hint: as the title is typed, show up to 3 similar existing requests (simple text match) with their reference and status.
- Request received page: reference AF-###, status, "what happens next" text, View request (must open THIS request), Dashboard.
- In-app notification "We received your idea" (§3 rule 8).
Lint, typecheck, build, test steps.
```

## Phase 4: requester tracking and the reply loop

```
Phase 4. Requester side (REQUIREMENTS.md §1, §3):
- Dashboard tiles with real counts (My requests, In progress, Needs my reply, Completed) and recent requests.
- My requests with working filters; new requests appear immediately.
- Request detail: plain-words status, timeline from status_history, every decision WITH its reason, what happens next.
- Needs details: requester sees the question and replies; the request returns to the queue under the SAME reference; days waiting shown.
- Notifications list for the requester.
This must pass the client's one test (§1): a new user submits, then later understands what happened and why.
Lint, typecheck, build, test steps.
```

## Phase 5: assessment, scoring and decisions

```
Phase 5. Foundry side (REQUIREMENTS.md §3, §5):
- Review queue: submitted and replied requests, oldest first, days waiting, flags for personal/financial/sensitive.
- Assessment page: all intake answers; set category; record business owner if known; score five criteria with guidance text, live weighted total and priority band; "simpler answer exists?" check; rationale.
- Decision panel: Accept to backlog | Ask for more details (writes a message, sets needs_details) | Decline | Defer (until date) | Mark duplicate (pick original) | Redirect (team) | Advice given. Reason required for all except accept; every decision written to decisions + status_history and notified to the requester.
- Only project_manager can decide; engineer can add feasibility notes.
Lint, typecheck, build, test steps.
```

## Phase 6: pipeline and delivery

```
Phase 6. REQUIREMENTS.md §3 rules 4–6:
- Pipeline board or table by stage with filters (stage, SU team, priority, category, engineer), days in stage, "stuck" flag after the threshold.
- Move through backlog → in_progress → business_testing → live → measuring → closed with gates: DPIA tick when personal/financial data; business owner named and tested before live.
- Engineer view: my allocated work, feasibility and progress notes.
- Panel: read-only summary.
Lint, typecheck, build, test steps.
```

## Phase 7: benefits and dashboards

```
Phase 7. REQUIREMENTS.md §6, §7:
- Benefit entry on the request: estimated at assessment, actual at measuring; efficiency helper (before/after minutes × frequency × people → hours/year); text-only benefits allowed.
- Foundry dashboard: stage counts, delivered, stuck and for how long, estimated vs actual by category and by SU team.
- Governance summary page readable in a minute; rolling totals estimated and actual shown separately; £ conversion shows its assumption; duplicates excluded.
- Charts in plain SVG/CSS with theme tokens; CSV export.
Lint, typecheck, build, test steps.
```

## Phase 8 (optional): hackathon and settings

```
Phase 8. REQUIREMENTS.md §4 hackathon mode and §3 rule 7:
- Hackathon entry: project_manager adds several opportunities in one table form, tagged source=hackathon with the business area; they join the same queue.
- Settings page (project_manager only): criteria weights, priority bands, waiting threshold, £/hour, benefit categories, stage labels.
Lint, typecheck, build, test steps.
```

## Phase 9: quality, accessibility and demo

```
Phase 9. REQUIREMENTS.md §8–§10:
- WCAG 2.2 AA pass on every page: keyboard order and visible focus, contrast of badges/text, labels, error messages, status never colour-only, plain language. List what you changed and add accessibility rows to docs/TEST_LOG.md.
- Empty, loading and error states everywhere.
- Automated tests: status mapping, weighted score and bands, benefit totals never mixing estimated/actual or counting duplicates, server-action validation, RLS (requester cannot read another's or a sensitive request).
- Update README (setup, demo accounts per role, how to run tests).
- Write docs/DEMO_SCRIPT.md: an 8-minute core-journey walkthrough split into five speaking parts.
- Final checklist comparing every item in REQUIREMENTS.md with the app: done / partial / not done.
```

---

## If something goes wrong

- **Build errors:** "Run npm run build, explain each error in one line, then fix it."
- **Design drift:** "Compare <page> with docs/design/<file>.png and fix every difference in layout, spacing, colour and wording."
- **RLS:** "Explain which policy blocks this and propose the smallest change that still keeps requesters and sensitive requests isolated."
