# AI Foundry: build requirements (Team H07 "Beta Build")

This is the single source of truth for building the prototype. It combines:

- the team's final problem statement (`docs/client/Problem_Statement_H07_final.docx`)
- the client's answers of 9 Nov (Set 1) and 16 Nov (Set 2) (`docs/client/*.pdf`)
- the CW2 handbook rules
- the Figma design (`docs/design/*.png`)

Section references such as "S2 §4.2" mean client answers Set 2, section 4.2.

Where the client says a decision is the team's own, this file records the team's working choice and marks it **[team decision, confirm]**.

---

## 1. Scope and priorities

| Priority | What | Source |
|---|---|---|
| 1 | **Core journey, end to end:** a staff member submits an opportunity → the Foundry assesses it against the five criteria and records a decision and reason → it is tracked through the pipeline, and the requester can see what has happened and why | S1 §6.2, S2 §9.1, §11.2 |
| 2 | **Benefits:** estimated benefit recorded at assessment, actual benefit recorded after go-live, a rolling total by category, and a governance view | S1 §6.2, §7.3; S2 §6.2–6.3 |
| 3 | **Hackathon support:** record several opportunities at once, then assess them like any other opportunity (optional in the brief) | S1 §6.2; S2 §12 |

Delivery rules:

- A smaller prototype that works from start to finish beats a large one where nothing connects. A realistic mock-up is acceptable and does not have to connect to a backend (S2 §9.2).
- Fewer, easier features win: plain language, a short form, and clear status in words (S2 §9.4).
- **The one test the client would run** (S2 §11.2): someone who has never seen the system submits an idea without help, then later finds out what happened to it and why.
- Requester group in scope: **Students' Union staff** (tutor's request). Teams are listed in `SU_TEAMS` in `src/lib/types.ts`. The design must still work for any LSBU staff (S2 §3.1).
- Use test data only. Data must never go to a public AI service. The prototype has no access to live LSBU systems (handbook 2.6; S2 §10.2).

## 2. Roles and permissions

| Role (app_role) | Who | Can do | Must not |
|---|---|---|---|
| `requester` | Students' Union staff | Submit opportunities; see **their own** requests, statuses, decisions and reasons; reply when asked for more detail | See other people's requests; change scores or statuses |
| `project_manager` | Digital Project Manager: runs the pipeline daily and uses the system most | Scope and assess; record decisions; set priority; move items through stages; assign the engineer and business owner; record benefits; change settings | — |
| `engineer` | AI Foundry Engineer | See allocated work; record feasibility advice and technical progress; move delivery stages | Record go/no-go decisions [team decision, confirm] |
| `panel` | Triage panel and governance (Finance and Infrastructure Panel) | Read-only pipeline summary and benefits dashboard | See the detail of requests flagged sensitive |

Further rules:

- Requests flagged **sensitive or confidential** are visible only to the requester, the project manager and the assigned engineer (S1 §5.3; S2 §3.3).
- Only `project_manager` can change settings: stages, categories, criteria weights and thresholds (S1 §5.3, §10.4).
- In real use, staff would sign in with University accounts. The prototype uses Supabase email sign-in; note this in the docs (S1 §9.2).

## 3. Workflow and statuses

The client asked for more than request → triage → backlog → live (S2 §4.2). Implement the workflow below and show each status in plain words in the UI.

```
submitted ──► needs_details ──► (requester replies, same reference) ──► submitted
    │
    ▼
assessing   (scoping with the requester + scoring against the five criteria)
    │
    ├─► declined    (reason required, shown to the requester)
    ├─► deferred    (reason + review date)
    ├─► duplicate   (link to the original reference; nothing is counted twice)
    ├─► redirected  (name the team it went to)
    ├─► advice_given  (solved without building anything)
    ▼
accepted / backlog ──► in_progress ──► business_testing ──► live ──► measuring ──► closed
```

Rules:

1. **One reference for life.** Format `AF-###`, kept from submission to benefits reporting. An unclear request goes back to the requester under the same reference, never as a new one (S2 §2.2, §4.4).
2. **Every decision is recorded:** the decision, the reason, who made it and when. This applies to accept, pause, stop, decline, defer, duplicate and redirect. Use `status_history` plus a `decisions` record (S1 §2.3; S2 §4.3).
3. **Needs details must not stall silently.** Show how many days each request has waited, and flag it after **[7 days, team decision, confirm]** (S2 §4.4).
4. **Business owner before go-live.** `live` is blocked until a named business owner is recorded and has confirmed testing (S1 §2.3; S2 §4.2).
5. **Personal or financial data flag.** It is set at intake. If set, moving to `in_progress` requires "DPIA completed" to be ticked (S1 §4.3, §9.1; S2 §4.2).
6. **After live, check benefits.** `measuring` is where actual benefits are recorded (S2 §4.2).
7. **Configurable.** Stages, categories, criteria and benefit categories live in settings tables, not hard-coded enums where practical (S1 §10.4; S2 §11.3).
8. **Notifications** are in-app, with optional mocked emails (handbook "Could"). As a minimum, tell the requester:
   - that their request was received
   - the decision and its reason
   - that more detail is needed
   - that the solution was delivered

   Send reminders for items waiting too long. Decisions always stay with people (S1 §2.4; S2 §4.5).

## 4. Intake form (Digital Front Door)

Keep it short. Ask about the problem, not the solution (S1 §3.3; S2 §8).

| Field | Required | Notes |
|---|---|---|
| Title | Yes | 5–120 characters |
| What happens today? (the problem in plain words, and who has it) | Yes | 20–2000 characters |
| Students' Union team | Yes | Dropdown from `SU_TEAMS`; defaults to the user's team |
| How often does the task happen? | Yes | Daily / Weekly / Monthly / Termly / Yearly |
| How many people do it? | Yes | Number |
| Roughly how long does it take each time? | Yes | Minutes or hours |
| Tools or spreadsheets used now | No | Free text |
| Involves personal data about staff or students? | Yes | Yes / No / Not sure |
| Involves financial data? | Yes | Yes / No / Not sure |
| Who would own and test a solution? | No | Can be added at scoping |
| Deadline or reason for urgency | No | |
| Attachment | No | Mock is fine; linked to the reference |

- The category is **assigned by the Foundry at scoping**, not by the requester (S1 §3.4).
- **Duplicate hint:** as the title is typed, show "similar requests" based on simple text match (S1 §3.5; S2 §1.5).
- **Hackathon mode:** `project_manager` can add several opportunities in one table-style form, tagged with the source `hackathon` (S1 §3.2; S2 §12).

## 5. Triage scoring [team decision, confirm]

The client leaves the scale, weights and thresholds to the team. The score supports a person's decision; it never makes the decision (S1 §4.2; S2 §5.1).

| Criterion | Scale | Default weight | Guidance shown to the scorer |
|---|---|---|---|
| Strategic alignment | 1–5 | ×1 | Supports PID objectives, e.g. removing spreadsheets |
| Benefit potential | 1–5 | **×2** | Staff time saved and how often it repeats |
| Complexity | 1–5 (5 = simplest) | ×1 | Fewer systems and less data risk |
| Resource requirements | 1–5 (5 = least) | ×1 | Engineer days, and business time to test |
| Speed to value | 1–5 | **×2** | How soon staff feel the benefit |

- **Weighting:** benefit potential and speed to value weigh most (S1 §4.3; S2 §5.2).
- **Total:** the weighted sum, out of 35. Show it live as the scores change.
- **Priority bands:** High at 28 or more, Medium at 18–27, Low at 17 or less. Weights and bands are editable in settings.
- **Before deciding**, record a "simpler answer exists?" check, plus a free-text rationale (S2 §5.3).
- Requesters see the decision and reason, not the scores **[team decision, confirm]** (S1 §5.3).

## 6. Benefits

Sources: S1 §7.1–7.4 and S2 §6.1–6.2.

- Record benefits by the six PID categories: efficiency, financial, service, risk reduction, data and strategic.
- Each benefit row has:
  - category
  - description
  - type: `estimated` or `actual`
  - unit: hours per year, £ per year, or text-only
  - amount
  - baseline or method, i.e. how it was worked out
  - the date it was recorded
- **Efficiency helper:** (minutes before − minutes after) × frequency × people, converted to hours per year.
- **Never mix or double-count:**
  - estimated and actual totals are always shown separately
  - each benefit belongs to exactly one opportunity
  - duplicates contribute nothing
- If hours are converted to £, show the rate used as an assumption, e.g. "£X per hour" from settings.
- Text-only benefits are listed in reports but not added into totals.

## 7. Dashboards

Sources: S1 §7.5; S2 §7.1.

- **Foundry view (detailed):**
  - count of opportunities at each stage
  - what has been delivered
  - what is stuck or waiting, and for how many days
  - estimated against achieved benefit, by category and by Students' Union team
- **Governance summary:** one screen readable in about a minute, showing pipeline totals, the rolling benefit totals (estimated and actual) and the top items. It is read-only for `panel`.
- **Charts:** plain SVG or CSS, styled with the theme tokens. Add a CSV export.

## 8. Look and accessibility

- **Visual style:** match `docs/design/*.png`:
  - left sidebar with the deep purple header
  - magenta primary buttons
  - lilac highlights
  - status badges with **text as well as colour**
  - Inter font

  Laptop first; a mobile-friendly intake form is a bonus (S2 §10.4).
- **Departments in the Figma screens** (Library services, Estates, Procurement) are placeholders. Use Students' Union teams instead.
- **WCAG 2.2 AA** (S2 §10.3):
  - keyboard access throughout
  - contrast checked
  - a label on every field
  - clear error messages
  - status never shown by colour alone
  - plain language

  Record the results in the test log.
- **Prototype fixes from the Figma review:**
  - "View request" opens the right request
  - a new request appears in My requests
  - reviewer navigation goes to reviewer screens

## 9. Security and data

- Row Level Security on every table. Requesters only ever read their own rows; sensitive rows are restricted as in §2.
- An audit trail of who changed what and when.
- Collect only what is needed. Use test data only, with realistic fictional Students' Union examples.
- AI features are optional. If you add one (e.g. suggesting a category or summarising a request), a person still makes every decision; document its cost and limits (S2 §10.2).

## 10. Evidence the team needs from the build

These are needed for the CW2 report and video:

- `docs/TEST_LOG.md`: test ID, requirement, steps, expected result, actual result, pass/fail, date and tester. The team runs and records the tests themselves.
- Screenshots of every key screen, including the triage scoring screen and the benefits dashboard.
- GitHub history showing commits from several members, with tagged releases per sprint.
- A short "how to demo" script covering the core journey for the 8-minute video, with every member speaking.
