# AI Foundry for the Students’ Union (prototype)

Team H07 "Beta Build" – LSBU CSI_6_ICT CW2. A working prototype for the LSBU AI
Foundry, built for one user group: **Students’ Union staff**. SU staff submit
automation and AI ideas from their team. The Foundry assesses, decides and
delivers them, and reports the benefits by category. **Test data only.**

Built with Next.js 15, TypeScript, Tailwind CSS v4 and Supabase; hosted on Vercel.

## What works

| Journey | Who | Page |
|---|---|---|
| Submit an idea through the Digital Front Door (inline errors, duplicate hint, confidential flag) | Requester | `/requests/new` |
| See "Request received" with the AF-### reference | Requester | `/requests/[id]/received` |
| Track my requests, filter them, see the timeline, decision and reason | Requester | `/dashboard`, `/my-requests`, `/requests/[id]` |
| Reply when the Foundry asks for more detail (same reference) | Requester | `/requests/[id]` |
| In-app notifications | Everyone | `/notifications` (bell in the top bar) |
| Assessment queue, waiting-days flag, reminders | Project Manager, Engineer | `/foundry/queue` |
| Weighted scoring (out of 35), priority band, "simpler answer?" check | Project Manager | `/requests/[id]` |
| Decisions with reasons: accept, needs details, decline, defer, duplicate, redirect, advice given | Project Manager | `/requests/[id]` |
| Pipeline with filters; DPIA and business-owner gates | Project Manager, Engineer | `/foundry/pipeline`, `/foundry/my-work` |
| Feasibility and progress notes | Project Manager, Engineer | `/requests/[id]` |
| Estimated and actual benefits, efficiency helper, rolling totals, CSV export | Project Manager, Engineer (Panel reads) | `/foundry/benefits` |
| One-minute governance summary (read-only) | Panel | `/foundry/governance` |
| Hackathon mode: add several ideas at once | Project Manager | `/foundry/hackathon` |
| Settings: stage names, weights, bands, categories, thresholds | Project Manager | `/foundry/settings` |
| Help assistant: questions about using the platform (Gemini, or the built-in guide without a key) | Everyone | `/assistant` ("Ask for help") |
| Idea coach: suggestions on a draft request before it is submitted | Requester | `/requests/new` |

## Quick start: demo mode (no database, 2 minutes)

```bash
npm install
cp .env.example .env.local     # Windows PowerShell: copy .env.example .env.local
npm run dev
```

With the Supabase values left empty, the app runs in **demo mode**: an
in-memory copy of the fictional test data that follows the same rules as the
database (who can see what, gates, reasons). A purple banner says so. The
login page has one-click buttons for every role. Data resets when the server
restarts.

Demo mode is for local clicking-through and screenshots only. Use Supabase
for the shared live link: the demo data is held in server memory, so it is not
shared reliably between Vercel instances.

## Demo accounts (all fictional)

Password for all: the `DEMO_PASSWORD` in `.env.local` (default `Foundry-Demo-2026!`).

| Email | Role | Lands on |
|---|---|---|
| `requester@aifoundry.test` | Requester – Alex Morgan (test), Advice Service | My dashboard |
| `requester2@aifoundry.test` | Requester – Sam Okafor (test), Clubs and Societies | My dashboard |
| `pm@aifoundry.test` | Digital Project Manager – Priya Shah (test) | Foundry dashboard |
| `engineer@aifoundry.test` | AI Foundry Engineer – Jordan Lee (test) | Foundry dashboard |
| `engineer2@aifoundry.test` | AI Foundry Engineer – Riley Chen (test) | Foundry dashboard |
| `panel@aifoundry.test` | Finance and Infrastructure Panel – Chris Bennett (test) | Governance summary |

## Set up with Supabase (about 20 minutes, once per team)

You need Node.js 20 or newer, Git, VS Code and a free GitHub account.

1. **Create the Supabase project.** Sign up at supabase.com (free plan) →
   New project → choose a **Europe** region (London if offered) → set a
   database password and save it somewhere safe.
2. **Create the tables.** In Supabase open **SQL Editor** → New query → paste
   all of `supabase/migrations/0001_initial_schema.sql` → **Run**. Then do the
   same, in order, with `0002_students_union.sql`, `0003_workflow.sql` and
   `0004_security_hardening.sql`. Each should say "Success. No rows returned".
   (If you already ran 0001 and 0002, just run 0003 and 0004.)
   With the Supabase CLI (`npx supabase login`, then
   `npx supabase link --project-ref <ref>`), `npx supabase db push` runs them all.
3. **Turn off public sign-ups** (only demo accounts should exist):
   Authentication → Sign In / Providers → turn off "Allow new users to sign up".
   The `/signup` page then shows Supabase's error, which is what we want for a
   shared link.
4. **Get your keys.** Project Settings → API (or API Keys). Copy the Project
   URL, the anon/publishable key and the service_role/secret key into
   `.env.local`.
5. **Add the demo accounts and test data.**
   ```bash
   npm run seed              # adds the accounts and 15 fictional requests
   npm run seed -- --reset   # wipes all requests first, then re-seeds
   ```
   For references that start at AF-001 again, run
   `truncate public.requests restart identity cascade;` in the SQL Editor
   before `npm run seed`.
6. **Run it.** `npm run dev` → http://localhost:3000.
7. **Check the security rules** (optional, recommended): paste
   `supabase/tests/rls_checks.sql` into the SQL Editor and run it after
   seeding. Every row (27) should say `PASS`. It changes no data: every attempted
   change is undone.

Only one person needs to do steps 1–5. Everyone else clones the repo, runs
`npm install`, and gets the `.env.local` values from that person privately
(not in WhatsApp groups, not in GitHub). Keep the service key with one person.

Real staff would sign in with their University (Microsoft) account. The
prototype uses Supabase email sign-in with fictional accounts instead.

## Live link (Vercel)

Live: https://ai-foundry-rho.vercel.app (Vercel project `ai-foundry`, connected to the Supabase project).

1. Push the repo to GitHub.
2. vercel.com → sign in with GitHub → Add New → Project → import the repo.
3. Environment Variables: add `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS=true` and
   `DEMO_PASSWORD` (the one-click demo buttons need it on the server).
   Optional: `GEMINI_API_KEY` and `GEMINI_MODEL` to switch the help assistant
   to AI (see `.env.example`).
   **Do not add the service role key.** Turn the demo buttons off
   (`NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS=false`) for anything public.
4. Deploy. Every push to `main` redeploys; every pull request gets a preview link.

## Checks

```bash
npm test            # unit tests: workflow, scoring, benefits, intake, access rules, assistant safety
npm run typecheck
npm run lint
npm run build
```

`npm test` also checks that the TypeScript copy of the workflow matches the
SQL in `0003_workflow.sql`, so the two cannot drift apart unnoticed.

## Working as a team (version control evidence)

- `main` is always working. Do each Jira story on a branch named after it:
  `git switch -c BB-30-hackathon-view`.
- Commit small and often with the Jira key: `BB-30: list hackathon ideas by event`.
- Open a pull request on GitHub; another team member reviews and merges it.
- Everyone commits under their own GitHub account, so the history shows who did what.

## Docs

- `CLAUDE.md` – project rules and map for Claude Code
- `docs/REQUIREMENTS.md` – what the client asked for
- `docs/REQUIREMENTS_STATUS.md` – each requirement: done, partial or not done, and the team decisions to confirm
- `docs/TEST_LOG.md` – test cases (appendix for the report)
- `docs/DEMO_SCRIPT.md` – 8-minute video script, five speakers
- `docs/ACCESSIBILITY.md` – what was done for WCAG 2.2 AA and what to check by hand
- `docs/BUILD_PLAN.md` – sprint plan and prompts
