# Build plan – what to do next

Final deadline: **Mon 14 December 2026, 17:00** (report, video, links).
Week 10 client meeting = user acceptance testing (UAT), so the core journey
must be live on Vercel before it.

Each step lists the Jira story, who could lead it, and a prompt to paste into
Claude Code in VS Code. Work on a branch per story, test it, log the test in
`docs/TEST_LOG.md`, then open a pull request for someone else to review.

> Before each prompt: make sure `CLAUDE.md` is in the project root. After each
> prompt: read the summary Claude gives you, run the site, try the feature
> yourself, and ask Claude to explain any line you don't understand. You may be
> asked about it at the assessment.

---

## Step 0 – Get everyone running (everyone, today)

- [ ] One person: Supabase project, run both migrations (0001 then 0002), turn off sign-ups, `npm run seed` (README steps 1–6).
- [ ] Create an empty private GitHub repo (no README), add all five members as collaborators, then from this folder:
  ```bash
  git init -b main
  git add .
  git commit -m "BB-26: starter prototype - intake, triage, pipeline, benefits"
  git remote add origin https://github.com/<you>/ai-foundry.git
  git push -u origin main
  ```
- [ ] Everyone: clone, `npm install`, add `.env.local`, `npm run dev`, sign in with each demo role.
- [ ] Deploy to Vercel and put the live link in Jira and the report.
- [ ] Move BB-22 (confirm tools access) to Done; note the stack change in the technical review and get the client to agree at the next meeting (the brief requires this).
- [ ] Confirm the Students’ Union focus with the client at the same meeting: are SU staff in scope for the Foundry, and what are the real SU team names? Update `SU_TEAMS` and `0002_students_union.sql` if they differ.

Already built in this starter (test and log them): BB-26 intake, BB-27 triage,
BB-28 pipeline, BB-29 benefits capture and totals, requester tracking.

---

## Sprint 3 (now → Sun 6 December)

### Step 1 – BB-30 Hackathon support

```text
Read CLAUDE.md first. Story BB-30: as an AI Foundry Engineer I want to capture
and assess the candidate projects each Students' Union hackathon produces, so
the best ideas enter the pipeline.

Add a new migration 0002_hackathons.sql with a `hackathons` table (id, name,
held_on date, business_area (an SU team from SU_TEAMS), notes) and a nullable `hackathon_id` foreign key
on `requests`. RLS: all signed-in users can read hackathons; only can_manage()
can insert/update. Update src/lib/types.ts.

On /requests/new, when source is "Hackathon", show a select of hackathons.
Add a /hackathons page (VIEW_ALL_ROLES) listing each hackathon with its
candidate projects, their triage totals and status, sorted by total score.
Add a small form for engineers/PMs to create a hackathon. Add a nav link.
Add two fictional hackathons to scripts/seed.ts and link the existing
hackathon requests to them. Follow existing patterns, keep it accessible,
then run typecheck, lint and build and explain what you changed.
```

### Step 2 – Possible duplicate warning (from the problem statement)

```text
Read CLAUDE.md. Our problem statement says duplicate requests waste triage
time. Story: as an AI Foundry Engineer I want to see possible duplicates when
I open a request, so I can merge or reject them quickly.

Add migration 0003_duplicates.sql: enable the pg_trgm extension and create a
SQL function possible_duplicates(p_request_id bigint) returning id, title,
status, similarity for other requests whose title is similar (similarity
> 0.3), top 5. Make it security invoker so RLS still applies, and only call it
for VIEW_ALL_ROLES. On /requests/[id], show a "Possible duplicates" panel with
links when there are matches. Explain how trigram similarity works in two or
three sentences so we can describe it in the report.
```

### Step 3 – Keep the requester informed (core journey)

```text
Read CLAUDE.md. The client's top priority includes "the requester able to see
what has happened". Story: as a Students' Union staff member I want to be notified when my
request changes status, so I don't have to keep checking.

Add migration 0004_notifications.sql: a `notifications` table (id, user_id,
request_id, message, read_at, created_at) with RLS so users only see and update
their own. Change change_request_status so it also inserts a notification for
the request's requester (message like "AIF-0007 moved to In triage: <note>").
In the Nav show "Notifications (n)" with the unread count, and add a
/notifications page listing them with a "Mark all as read" Server Action.
Test with the engineer and requester demo accounts and explain the changes.
```

### Step 4 – BB-31 Framework: workflow rules and governance

```text
Read CLAUDE.md. Story BB-31: the tool should enforce the Foundry's workflow
and governance steps.

In a new migration, update change_request_status so only these moves are
allowed: submitted→triage|rejected, triage→backlog|rejected,
backlog→in_progress|rejected, in_progress→delivered, delivered→measuring,
measuring→closed. Moving to backlog must require a triage score to exist.
Raise clear error messages. In the status form on /requests/[id], only offer
the allowed next statuses. Add a /how-it-works page (all signed-in users)
showing the stages, who does what (requester, AI Foundry Engineer, Digital
Project Manager, Finance and Infrastructure Panel) and the five triage
criteria. Explain the rules so we can put them in the Design section.
```

Sprint 3 retrospective (BB-39) at the end of the sprint.

---

## Sprint 4 (Mon 7 → Mon 14 December)

### Step 5 – Client UAT (Week 10 meeting, BB-19)

- Reset the data: `npm run seed -- --reset`.
- Give the client the live link and the demo accounts; ask them to try the core
  journey with a UAT script (Badhon writes it from `docs/TEST_LOG.md`).
- Record their feedback in the confirmed meeting notes and turn each point into
  a Jira story. Fix the top ones first. This is the "client feedback" the
  Development marks ask for.

### Step 6 – Benefits export for governance reporting

```text
Read CLAUDE.md. Story: as a member of the Finance and Infrastructure Panel I
want to download the benefits totals, so I can include them in governance
reports. Add a Route Handler at /benefits/export that returns a CSV of every
benefit with request ref, title, SU team, category, amount, unit and
realised/estimated, using the signed-in user's Supabase client so RLS applies.
Add a "Download CSV" link on /benefits. Explain how a Power BI user could load
this CSV or connect Power BI Desktop to the Supabase Postgres database.
```

### Step 7 – Automated tests and accessibility check

```text
Read CLAUDE.md. Add Playwright end-to-end tests in tests/ for the core
journey: requester submits a request and sees it in My requests; engineer
scores it and moves it to backlog; requester sees the new status and the note;
panel sees benefits totals; requester cannot open /triage. Use the demo
accounts from env variables. Add @axe-core/playwright and fail the test if any
page has serious or critical accessibility violations. Add an npm script
"test:e2e". Explain how to run the tests and read the report.
```

Screenshot the passing test report for the Testing section.

### Step 8 – Polish for the video

- Reset data, check every page on a phone width, fix anything awkward.
- Video (max 8 minutes, all five members): problem and client → stack and why
  → live demo of the journey by role → testing and GitHub history → client
  feedback and what changed → what you would do next.

---

## Optional stretch

- **Microsoft sign-in:** Supabase supports an Azure (Microsoft Entra) login
  provider. It needs an app registration in Entra ID; LSBU's tenant will
  probably not allow students to do this, so only try it with a personal Azure
  account and describe it as the path to production in the report.
- **AI feature:** suggest the SU team and benefit category from the request text.
  Only with test data, and say in the technical review which AI service
  processes the text and where.
