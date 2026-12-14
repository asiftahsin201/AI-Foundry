# Test log

Team H07 Beta Build – AI Foundry prototype for Students’ Union staff. Test data only.
Fill in **Actual**, **Result**, **Tester** and **Date** when you run each test.
Add a row for every bug fix and every client UAT finding. Link failures to a
Jira bug (BB-33).

Rows marked **"run by Claude Code — team to re-run and confirm"** were run
automatically while building (browser script in demo mode, unit tests, and the
SQL checks on a local Postgres). They are not evidence until a team member
re-runs them by hand, ideally on the Supabase build, and signs the row.

Demo password for every account: the `DEMO_PASSWORD` in `.env.local`.

## Functional and security tests

| ID | Jira | Test | Steps | Expected result | Actual | Result | Tester | Date |
|---|---|---|---|---|---|---|---|---|
| T01 | Auth | Sign in works | Sign in as requester@aifoundry.test with the demo password | Taken to My dashboard; name and role shown in the sidebar | As expected (demo-account button and form both used) | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T02 | Auth | Wrong password rejected | Sign in with a wrong password | "Email or password not recognised." shown; not signed in | | | | |
| T03 | Auth | Signed-out users blocked | Sign out, then open /foundry/queue directly | Redirected to /login | | | | |
| T04 | BB-26 | Submit a valid request | As requester, fill all required fields and submit | "Request received" page with an AF-### reference; request appears in My requests as Submitted | As expected; "View request" opened the same request | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T04b | BB-26 | SU teams listed, own team preselected | As requester open the team list on the intake form | Only Students’ Union teams, plus Other; the requester's own team is preselected | Advice Service preselected for Alex | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T05 | BB-26 | Required fields checked | Submit with a 3-character title and the rest empty | Error summary at the top plus an error under each field; nothing saved | Summary and inline errors shown; no request created | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T06 | BB-26 | Keyboard only | Complete the intake form using only Tab, Space and Enter | Every field reachable; focus visible; form submits | | | | |
| T07 | Core journey | Requester sees history | As requester open AF-001 (In progress) | Timeline shows each stage with dates and notes; decision reason shown; no scores | As expected | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T08 | Security | Requester sees only own requests | Sign in as requester2@aifoundry.test; open another requester's /requests/ID | Only Sam's requests listed; the other request shows Not found (404) | As expected | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T09 | Security | Requester cannot use Foundry pages | As requester open /foundry/queue | Redirected to My dashboard; no Foundry links in the menu | As expected | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T10 | BB-27 | Weighted score | As PM, open an Assessing request, set scores 3, 4, 3, 3, 5 | Live total 27 / 35, band Medium; after saving, the total stays 27 | Checked with other scores: the live total (29 / 35, High) matched the saved total. Re-run with these exact values | Partly run | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T11 | BB-27 | Assessment queue | As PM open /foundry/queue | New and replied requests listed with days waiting; over 7 days flagged | Days waiting and "Replied" flag shown as expected | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T12 | BB-28 | Accept needs a score and the "simpler answer?" check | As PM choose Accept on an unscored request | Error asking for the score and check first; status unchanged | As expected; accept worked once scored and checked | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T13 | BB-28 | Decline needs a reason | As PM choose Decline with an empty reason | Error asking for a reason; status unchanged | Blocked in the form and in the database (SQL check) | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T14 | BB-29 | Record a benefit | As PM add an Efficiency benefit, actual, 100 hours per year | Shown on the request; /foundry/benefits actual hours go up by 100; estimated unchanged | | | | |
| T15 | BB-29 | Panel is read-only | As panel open a non-sensitive request | Can see the pipeline summary and benefits; no forms to change anything | Panel lands on the governance summary; database refuses panel updates (SQL check) | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T16 | BB-29 | Six categories | As panel open /foundry/benefits | All six PID categories listed, estimated and actual separate | | | | |
| T17 | Quality | Laptop and phone width | Open each page at 1280px and at 390px wide | No overlapping text; intake form usable on a phone; tables scroll sideways | | | | |
| T18 | Quality | Live link | Open the Vercel link on a different device | Site loads; sign-in works | | | | |
| T19 | Core journey | The client's test: idea to outcome | New requester submits an idea without help; PM scores and accepts it; later the requester opens it | The requester can see the status in plain words, the decision and the reason | Full journey worked end to end in demo mode | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T20 | BB-26 | Duplicate hint | On the intake form type "Advice appointment" in the title | "Similar requests" lists the Advice Service appointment reminders request | As expected | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T21 | Core journey | Needs details and reply (same reference) | As PM choose Needs details with a question; as requester reply | Requester sees "Needs your reply" and the question; after replying it returns to Submitted with the same AF-### and shows "Replied" in the queue | As expected | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T22 | Core journey | Notifications | Submit a request; have the PM record a decision | Bell count goes up; /notifications lists "Request received" and the decision | As expected | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T23 | BB-28 | DPIA gate | Request with personal data = Yes, DPIA not ticked: try to move to Being built | Blocked with a message about the DPIA; works once DPIA is ticked | As expected (form and SQL check) | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T24 | BB-28 | Business owner gate | Try to move from Being tested to Live with no business owner, then with an owner who has not confirmed testing | Both blocked with a clear message; works once both are set | As expected | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T25 | Security | Sensitive request | Open "Draft replies for advisers to check" as panel and as engineer2 | Not found for both; the pipeline shows it as "Confidential request"; PM, the assigned engineer and the requester can open it | As expected (browser and SQL check) | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T26 | BB-29 | Duplicates not counted | Compare benefit totals with the duplicate request's 150 h estimate | The 150 h is not in any total | As expected (unit test and SQL check) | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T27 | BB-29 | CSV export | As PM open /foundry/benefits and choose Download CSV | A CSV opens in Excel with one row per benefit; requesters get 403 | CSV downloaded with one row per benefit; requester got 403. Not opened in Excel | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T28 | BB-30 | Hackathon mode | As PM add three ideas on /foundry/hackathon with an event name | All three appear in the queue, tagged Hackathon, each with its own AF-### | As expected | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T29 | Settings | PM changes settings | As PM rename a stage and change a weight on /foundry/settings | Saved; new label shows on badges; engineer cannot open settings | Saved successfully. Badge label change and engineer access not checked | Partly run | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T30 | BB-27 | Reminders | As PM press "Send reminders" on the queue | Requesters waiting over 7 days get one reminder; pressing again the same day sends none | As expected | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T31 | Security | Nobody can change their own role | As requester, try to update own role (SQL check) | Refused by the database | As expected | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T32 | Security | Database rule checks | Run `supabase/tests/rls_checks.sql` in the Supabase SQL Editor after seeding | All 27 rows say PASS; no data changed | 27/27 PASS on the Supabase project after seeding; data unchanged | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T33 | Quality | Unit tests | `npm test` | All tests pass | 24/24 pass (14/12/2026, after the assistant was added) | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T34 | Quality | Typecheck, lint, build | `npm run typecheck`, `npm run lint`, `npm run build` | No errors | No errors or warnings | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T35 | Accessibility | Screen reader spot check | With NVDA (Windows) or VoiceOver (Mac) submit a request and read the error messages | Each field's label and hint are read; errors are announced | | | | |
| T36 | Accessibility | Colour contrast | Check badges, buttons and hint text with the WebAIM contrast checker | All text at least 4.5:1 (large text 3:1) | | | | |
| T37 | Accessibility | Zoom to 200% | Zoom the browser to 200% on the intake form and request page | Nothing cut off; no sideways scrolling except tables | | | | |
| T38 | Security | Supabase security advisor | Supabase → Advisors → Security (or `npx supabase db advisors --remote`) | No errors. Remaining warnings are explained in docs/REQUIREMENTS_STATUS.md | 0 errors after migration 0004 (3 before). Remaining warnings are the expected ones | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T39 | Core journey | Full browser run on Supabase | Run the core journey on the real database (all roles) | Same results as in demo mode | 32/32 browser checks passed against Supabase; data then reset and re-seeded | Pass | Run by Claude Code — team to re-run and confirm | 13/12/2026 |
| T40 | Assistant | Help assistant answers (no AI key) | Sign in as requester → Ask for help → press a suggested question, then ask "What does On hold mean?" | Answers from the help guide, marked "From the help guide" | Both answered from the guide; "On hold" answered on its own | Pass | Run by Claude Code — team to re-run and confirm | 14/12/2026 |
| T41 | Assistant | Personal data is blocked | Ask a question containing an email address or student number | "Not sent" warning; nothing sent to the AI; the question stays in the box to edit | As expected (also covered by `npm test`) | Pass | Run by Claude Code — team to re-run and confirm | 14/12/2026 |
| T42 | Assistant | Idea coach | New request → Check my request, empty and then with "We want a chatbot" | Checklist of what to add; a note that it describes a solution; the form is not changed | As expected; title kept | Pass | Run by Claude Code — team to re-run and confirm | 14/12/2026 |
| T43 | Assistant | Signed-out access | POST to `/api/assistant` without signing in | Refused (sent to the login page) | Refused (redirect to login) | Pass | Run by Claude Code — team to re-run and confirm | 14/12/2026 |
| T44 | Assistant | With Gemini switched on | Set `GEMINI_API_KEY` and `GEMINI_MODEL`, restart, ask 3 questions and use the idea coach | Short UK-English answers labelled as AI; falls back to the guide if the quota runs out | | | | |
| T45 | Hosting | Live site on Vercel | Open https://ai-foundry-rho.vercel.app, sign in with a demo button, open My requests and Ask for help | Real Supabase data (no demo banner); assistant answers | Signed in as requester; AF requests loaded from Supabase; assistant answered; no console errors | Pass | Run by Claude Code — team to re-run and confirm | 14/12/2026 |

## Client UAT (Week 10)

| ID | Client feedback | Jira story | Change made | Re-tested |
|---|---|---|---|---|
| U01 | | | | |
