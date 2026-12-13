# Demo script: 8-minute video

Five speakers, about 1½ minutes each. Speaker names are placeholders: put your
own in. Everything shown is fictional test data.

## Before recording

- Fresh data: on Supabase run `npm run seed -- --reset`; in demo mode just restart `npm run dev`.
- Browser at 110% zoom, a 1440×900 window, bookmarks bar hidden, no other tabs.
- Login page open, with the demo-account buttons showing (`NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS=true`).
- Rehearse once: the timings below assume no typing mistakes. Paste longer text from a note.
- Text to paste for the new idea:
  - Title: `Society event attendance counts`
  - What happens today: `Society treasurers count sign-in sheets by hand after every event and type the numbers into a spreadsheet for the activities team.`

---

## 0:00–0:45 · Speaker 1: the problem and who it is for

**Screen:** login page.

> "The AI Foundry gets ideas for automation from all over LSBU, but today they
> arrive by email and nobody can see what happened to them. Our tutor asked us
> to focus on one group, Students' Union staff. Our prototype gives them one front door for ideas.
> It also gives the Foundry one place to assess, decide and deliver them, and
> reports the benefits to the governance panel. Everything you'll see is test
> data. We'll follow one idea from start to finish, which is the test the client said they'd run."

## 0:45–2:15 · Speaker 2: an SU staff member submits an idea

**Screen:** click the demo button for **requester@aifoundry.test** (Alex Morgan).

1. Dashboard: "Alex works in the Advice Service. They can see their requests and anything waiting for them."
2. **New request** (sidebar). Press **Submit** with the form empty. Point at the error summary and the message under each field.
3. Type `Advice appointment` in the title. Point at **Similar requests**: "It warns us before we submit a duplicate."
4. Clear it and paste the title and description above. Show that the team is already filled in. Fill in: Weekly, 6 people, 20 minutes, personal data **No**, financial data **No**. Submit.
5. **Request received** page: "One AF reference for life." Click **View request** to show the timeline.
6. Open **My requests** → **Needs my reply** filter → *Marketing content calendar from the events list*. Read the Foundry's question, type a short reply, send it.

> "It goes back to the Foundry under the same reference, not as a new request."

## 2:15–3:45 · Speaker 3: the Project Manager assesses and decides

**Screen:** sign out → demo button for **pm@aifoundry.test** (Priya Shah).

1. **Review queue**: show days waiting, the red "waiting too long" flag, and the **Replied** flag on Alex's reply.
2. Open *Society event attendance counts*. Choose **Accept**: "Accept is blocked until it has been scored and the simpler-answer check is done. The score supports a person's decision; it never makes it."
3. Score it. Move the sliders and show the **live total out of 35** and the **priority band** changing. Benefit potential and speed to value count double. Tick **I have checked whether a simpler answer exists**, add a rationale, and choose the category. Save.
4. Choose **Accept** again. It works. Then show that **Decline** with an empty reason is refused.

> "Every decision is stored with who made it, when and why, and the requester sees the reason, but never the scores."

## 3:45–5:15 · Speaker 4: delivery, gates and security

**Screen:** still Priya.

1. **Delivery pipeline**: filter by stage or team. Point at **Confidential request**: "Sensitive ideas are counted, but only the requester, the PM and the assigned engineer can open them."
2. Open *Summarise course rep feedback themes* (Accepted; personal data "Not sure", so a DPIA is needed). Try **Being built**: refused until the **DPIA** is ticked. Tick it and move it.
3. Open *Society funding claim checks* (Being tested). Try **Live**: refused until a **business owner** is named and has confirmed testing. Fill both in, then move it to Live.
4. Sign in with **engineer@aifoundry.test** (Jordan Lee) → **My work**: "Engineers see their allocated work, add feasibility and progress notes, and move delivery stages, but they don't make go/no-go decisions."

> "These rules live in the database, not just in the screens. Even if someone
> went around the website, the database would refuse."

## 5:15–6:45 · Speaker 5: benefits and governance

**Screen:** Priya again.

1. Open *Advice Service appointment reminders* (Measuring). Add an **actual** efficiency benefit with the **helper**: minutes before and after × times a year × people = hours a year. Show the baseline/method field.
2. **Benefits** page: estimated and actual shown side by side and never added together; by category and by SU team; the £ figure shows the rate used. "The duplicate request's 150 hours isn't counted anywhere." Click **Download CSV**.
3. **Hackathon entry**: "After an ideas event the PM can enter several ideas at once; they join the same queue."
4. Sign in with **panel@aifoundry.test** (Chris Bennett), who lands on the **Governance summary**: "One screen the panel can read in a minute, read-only."

## 6:45–8:00 · Speaker 1 (or all): how we built and tested it, and what's next

**Screen:** test log, then back to Alex's dashboard showing the new request's timeline.

> "We tested every requirement and logged it: unit tests for the scoring and
> benefit rules, a security check script that proves who can see what, and
> hand tests for keyboard use and accessibility. Settings let the Foundry
> change stage names, weights, bands and the waiting threshold without code.
> Next steps would be University sign-in, email notifications and the
> client's confirmation of our scoring weights. Back to Alex: they can see
> exactly what happened to their idea, and why. Thank you."

---

### If something goes wrong while recording

- Wrong page or stale data: sign out, sign back in, or re-seed.
- A form error you didn't mean: just read it out. It shows the validation working.
