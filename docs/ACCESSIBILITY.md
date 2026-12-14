# Accessibility notes (target: WCAG 2.2 AA)

This file lists what the code already does and what the team still has to check
by hand. Record the hand checks in `docs/TEST_LOG.md` (T06, T17, T35–T37).

## Built in

| Area | What we did | WCAG |
|---|---|---|
| Page language | `<html lang="en-GB">` | 3.1.1 |
| Skip link | "Skip to main content" is the first thing Tab reaches | 2.4.1 |
| Labels | Every input has a visible `<label>`; radio groups use `<fieldset>` and `<legend>` | 1.3.1, 3.3.2 |
| Hints | Hints are linked with `aria-describedby`, so screen readers read them with the field | 1.3.1 |
| Errors | An error summary at the top (`role="alert"`) plus a message under each field, linked by `aria-describedby`; `aria-invalid` on the field | 3.3.1, 3.3.3 |
| Success and error notices | `role="status"` / `role="alert"` so they are announced | 4.1.3 |
| Status not by colour alone | Every badge shows the status in words; the priority band is written out | 1.4.1 |
| Focus | A thick magenta focus outline on every button, link and field (`focus-visible`) | 2.4.7 |
| Target size | Buttons, filter chips and fields are at least 44px tall | 2.5.8 (24px minimum) |
| Navigation | The current page is marked with `aria-current="page"` in the sidebar | 2.4.8 |
| Tables | Column headers use `<th scope="col">` | 1.3.1 |
| Charts | Bars are plain HTML with the numbers written next to them, so nothing is only in the picture | 1.1.1 |
| Sliders (scoring) | Native range inputs with labels and the value shown in text; arrow keys work | 2.1.1 |
| Motion | Transitions are switched off when the user prefers reduced motion | 2.3.3 (AAA, bonus) |
| Help assistant | The conversation is a live log (`role="log"`) read out as replies arrive; the question box has a visible label and hint; errors use `role="alert"`; Enter sends and Shift+Enter adds a line; suggested questions are real buttons | 4.1.3, 2.1.1, 3.3.2 |
| Idea coach | A labelled section with a normal button; suggestions appear in a polite live region and never change the form | 4.1.3, 3.3.5 |
| Plain language | Short sentences, UK English, statuses in plain words (e.g. "Needs your reply") | 3.1.5 (AAA, bonus) |

## Still to check by hand (team)

1. **Keyboard only** (T06): submit a request, reply, and as PM score and decide,
   using only Tab, Shift+Tab, Space, Enter and the arrow keys. Is focus always visible?
   Is the order logical?
2. **Screen reader** (T35): NVDA on Windows (free) or VoiceOver on Mac. Check
   labels, hints and error messages are read out.
3. **Contrast** (T36): check the badge colours, the hint text and the white text on
   the magenta button with the WebAIM contrast checker (at least 4.5:1).
4. **Zoom and reflow** (T37): 200% zoom, and a 320px-wide window.
5. **Automated scan:** run Lighthouse (Chrome DevTools → Lighthouse → Accessibility)
   on the login, intake and request pages; paste the scores into the test log.

## Known limits

- Wide tables (pipeline, benefits) scroll sideways on a phone. That is allowed for data tables.
- The attachment field records only the file name (a mock); there is no real upload to test.
