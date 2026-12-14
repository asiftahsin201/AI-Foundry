# Requirements status

Checked against `docs/REQUIREMENTS.md` on 13/12/2026. Section numbers match
that file. **Done** means built and tested (see `docs/TEST_LOG.md`).
**Partial** means some of it is built. **Not done** means it is not built.

## 1. Scope and priorities

| Requirement | Status | Where / notes |
|---|---|---|
| Priority 1: core journey, end to end | Done | Intake → assessment → decision with reason → pipeline → requester sees what happened and why (T19) |
| Priority 2: benefits (estimated, actual, rolling totals, governance view) | Done | `/foundry/benefits`, `/foundry/governance` |
| Priority 3: hackathon support | Done | `/foundry/hackathon`: up to 6 ideas at once, tagged Hackathon |
| SU staff as the requester group; works for any staff | Done | SU teams in `SU_TEAMS`; wording is generic enough for other teams |
| Test data only; no live LSBU systems; no public AI service | Done | All data is fictional, with `@aifoundry.test` emails; no AI service is called |

## 2. Roles and permissions

| Requirement | Status | Where / notes |
|---|---|---|
| Requester: submit, see own requests, decisions and reasons, reply | Done | RLS policy "requests: who can read"; T08 |
| Project Manager: assess, decide, prioritise, move, assign engineer and owner, benefits, settings | Done | |
| Engineer: allocated work, feasibility and progress notes, move delivery stages; no go/no-go | Done | Engineers can move only requests allocated to them (`/foundry/my-work`) |
| Panel: read-only pipeline summary and benefits; no detail of sensitive requests | Done | `/foundry/governance`; sensitive titles hidden (T25) |
| Sensitive requests visible only to requester, PM, assigned engineer | Done | RLS + `pipeline_overview()` |
| Only the PM changes settings | Done | RLS "PM edits" on every settings table |
| Note that real use would be University sign-in | Done | README |

## 3. Workflow and statuses

| Requirement | Status | Where / notes |
|---|---|---|
| Full status list in plain words | Done | 14 statuses; labels editable in settings |
| One AF-### reference for life; replies keep the same reference | Done | Generated column; `reply_to_request()` (T21) |
| Every decision recorded with reason, who and when | Done | `decisions` table, written in the same transaction as the status change |
| Needs details shows days waiting, flagged after 7 days | Done | Queue and dashboards; threshold in settings |
| Business owner before go-live | Done | Database trigger (T24) |
| Personal or financial data → DPIA before in progress | Done | Database trigger (T23). "Not sure" counts as yes |
| Actual benefits recorded at measuring | Done | Benefit form on the request page |
| Configurable stages, categories, criteria | Done | Settings tables; `/foundry/settings`. The order of stages and the allowed moves are fixed in code |
| Notifications: received, decision and reason, more detail needed, delivered | Done | In-app, with a bell count (T22) |
| Reminders for items waiting too long | Done | "Send reminders" button, at most one per request per day (T30) |
| Optional mocked emails | Not done | Optional "Could" item; in-app notifications only |

## 4. Intake form

| Requirement | Status | Where / notes |
|---|---|---|
| All fields in the table, with the lengths and options given | Done | `/requests/new` |
| Team defaults to the user's team | Done | From the profile (T04b) |
| Attachment (mock) | Partial | The file name is recorded against the request; the file itself is not uploaded (a mock, as allowed) |
| Category assigned by the Foundry, not the requester | Done | Set by the PM during assessment |
| Duplicate hint as the title is typed | Done | Simple word match; sensitive requests never suggested (T20) |
| Hackathon mode for the PM | Done | T28 |

## 5. Triage scoring

| Requirement | Status | Where / notes |
|---|---|---|
| Five criteria 1–5 with guidance | Done | Sliders with guidance text |
| Weights ×1, ×2, ×1, ×1, ×2; total out of 35, live | Done | Saved total is computed in the database |
| Bands High ≥ 28, Medium 18–27, Low ≤ 17; editable | Done | `/foundry/settings` |
| "Simpler answer exists?" check and rationale before deciding | Done | Accept is blocked without them (T12) |
| Requesters see decision and reason, not scores | Done | Enforced by RLS on `triage_scores` |

## 6. Benefits

| Requirement | Status | Where / notes |
|---|---|---|
| Six PID categories (plus PM can add more) | Done | |
| Every field: category, description, type, unit, amount, baseline or method, date | Done | |
| Efficiency helper | Done | On the benefit form; uses the request's frequency and people |
| Never mix estimated and actual; one opportunity per benefit; duplicates count nothing | Done | Views and unit tests (T26) |
| £ conversion shows the rate as an assumption | Done | Rate from settings, shown next to the figure |
| Text-only benefits listed but not summed | Done | |

## 7. Dashboards

| Requirement | Status | Where / notes |
|---|---|---|
| Foundry view: counts by stage, delivered, stuck with days, estimated vs achieved by category and team | Done | `/foundry`, `/foundry/benefits` |
| Governance summary, readable in a minute, read-only | Done | `/foundry/governance` |
| Plain SVG/CSS charts; CSV export | Done | No chart library; CSV with formula-injection guard (T27) |

## 8. Look and accessibility

| Requirement | Status | Where / notes |
|---|---|---|
| Match the Figma style (sidebar, magenta buttons, lilac, Inter, text badges) | Done | Compared with `docs/design/*.png` |
| SU teams instead of Figma placeholder departments | Done | |
| WCAG 2.2 AA | Partial | Built in (see `docs/ACCESSIBILITY.md`); keyboard, screen reader, contrast and zoom still need a manual check by the team (T06, T35–T37) |
| Figma review fixes: View request, new request listed, reviewer navigation | Done | T04 |
| Mobile-friendly intake form (bonus) | Partial | Responsive layout; not tested on a phone yet (T17) |

## 9. Security and data

| Requirement | Status | Where / notes |
|---|---|---|
| RLS on every table; requesters only their own rows | Done | `supabase/tests/rls_checks.sql`: 27/27 PASS on Supabase (T32). Security advisor: 0 errors (T38) |
| Audit trail | Done | `audit_log`, PM can read |
| Collect only what is needed; fictional data | Done | |
| Optional AI feature | Not done | Left out on purpose: no data may go to a public AI service, and the brief makes it optional |

## 10. Evidence

| Requirement | Status | Where / notes |
|---|---|---|
| Test log | Partial | Rows filled by Claude Code must be re-run and signed by the team |
| Screenshots of key screens | Not done | Team to take them from the Supabase build (login, intake, assessment, pipeline, benefits, governance) |
| GitHub history from several members, tagged releases | Not done | Folder is not yet a git repository; see suggested commits in the hand-over |
| Demo script for the 8-minute video | Done | `docs/DEMO_SCRIPT.md` |

## Extra beyond the requirements

| Feature | Status | Where / notes |
|---|---|---|
| Help assistant ("Ask for help") for every role | Done | `/assistant`. Answers from the built-in guide; uses Google Gemini when `GEMINI_API_KEY` and `GEMINI_MODEL` are set. Not in REQUIREMENTS.md: confirm with the client and tutor that it is welcome |
| Idea coach on the New request form | Done | Suggests what to add to a draft; never changes or submits the form |
| Personal data never sent to the AI | Done | `src/lib/assistant/safety.ts` blocks emails, phone and student numbers, NI numbers, postcodes and card numbers; unit tested |
| Gemini free tier and data use | Team decision | The free tier may let Google use what is sent. Acceptable here because only test data is used and personal data is blocked; state this in the report |

## Team decisions to confirm with the client

Each is set to the default in `REQUIREMENTS.md` and can be changed without code
unless noted.

| Decision | Current default | Where to change it |
|---|---|---|
| Engineers cannot record go/no-go decisions | PM only | Code + SQL (`record_decision`) |
| "Needs details" flagged after | 7 days | Settings |
| Weights | ×1, ×2, ×1, ×1, ×2 (max 35) | Settings |
| Priority bands | High ≥ 28, Medium ≥ 18 | Settings |
| Requesters see scores? | No: decision and reason only | SQL policy on `triage_scores` |
| DPIA needed when data answer is "Not sure" | Yes, treated as yes | SQL trigger + `workflow.ts` |
| £ per staff hour for conversions | £20 | Settings |
| Times a year per frequency | Daily 230, weekly 46, monthly 12, termly 3, yearly 1 | `FREQUENCIES` in `src/lib/types.ts` |
| SU team names | Example list | `SU_TEAMS` + check constraint (new migration) |

## Supabase security advisor: remaining warnings (expected)

| Warning | Why it is acceptable |
|---|---|
| Signed-in users can run security-definer functions (`pipeline_overview`, `similar_requests`, `reply_to_request`, `send_waiting_reminders`, `benefit_totals*`, `current_role_is`) | The app needs them. Each checks the caller's role or ownership inside, and signed-out visitors cannot run them (migration 0004) |
| `rls_auto_enable` | Supabase's own function, not ours; execute has been removed from app roles |
| Leaked password protection off | Dashboard setting (Authentication → Passwords); on some plans it is a paid feature. Demo accounts only |
| `auth_rls_initplan`, `multiple_permissive_policies` | Performance tips for large tables; no effect at prototype size |
