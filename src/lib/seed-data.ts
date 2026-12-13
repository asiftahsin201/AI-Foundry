// Fictional test data, shared by scripts/seed.ts (Supabase) and demo mode.
// Every name, team member and request here is invented. Never add real LSBU
// or Students' Union people, cases or requests.
import type { Status } from "@/lib/status";
import type {
  Band,
  BenefitType,
  BenefitUnit,
  Category,
  Criterion,
  DecisionKind,
  Frequency,
  Role,
  SuTeam,
  YesNoUnsure,
} from "@/lib/types";

export type UserKey = "req1" | "req2" | "eng" | "eng2" | "pm" | "panel";

export const DEMO_USERS: {
  key: UserKey;
  email: string;
  name: string;
  role: Role;
  employee_id: string;
  su_team: SuTeam | null;
}[] = [
  { key: "req1", email: "requester@aifoundry.test", name: "Alex Morgan (test)", role: "requester", employee_id: "EMP-1042", su_team: "Advice Service" },
  { key: "req2", email: "requester2@aifoundry.test", name: "Sam Okafor (test)", role: "requester", employee_id: "EMP-1107", su_team: "Clubs and Societies" },
  { key: "eng", email: "engineer@aifoundry.test", name: "Jordan Lee (test)", role: "engineer", employee_id: "EMP-2071", su_team: null },
  { key: "eng2", email: "engineer2@aifoundry.test", name: "Riley Chen (test)", role: "engineer", employee_id: "EMP-2072", su_team: null },
  { key: "pm", email: "pm@aifoundry.test", name: "Priya Shah (test)", role: "project_manager", employee_id: "EMP-2001", su_team: null },
  { key: "panel", email: "panel@aifoundry.test", name: "Chris Bennett (test)", role: "panel", employee_id: "EMP-3005", su_team: null },
];

// Defaults for the settings tables (same values as 0003_workflow.sql).
export const DEFAULT_CRITERIA: Criterion[] = [
  { key: "strategic_alignment", label: "Strategic alignment", guidance: "Supports the PID objectives, for example removing spreadsheets or manual re-keying. 5 = strongly.", weight: 1, sort_order: 1 },
  { key: "benefit_potential", label: "Benefit potential", guidance: "Staff time saved and how often the task repeats. 5 = large, frequent saving.", weight: 2, sort_order: 2 },
  { key: "complexity", label: "Complexity", guidance: "Fewer systems and less data risk. 5 = simplest.", weight: 1, sort_order: 3 },
  { key: "resource_requirements", label: "Resource requirements", guidance: "Engineer days, plus business time to test. 5 = needs the least.", weight: 1, sort_order: 4 },
  { key: "speed_to_value", label: "Speed to value", guidance: "How soon staff feel the benefit. 5 = within weeks.", weight: 2, sort_order: 5 },
];
export const DEFAULT_BANDS: Band[] = [
  { key: "high", label: "High", min_score: 28 },
  { key: "medium", label: "Medium", min_score: 18 },
  { key: "low", label: "Low", min_score: 0 },
];
export const DEFAULT_CATEGORIES: Category[] = [
  { key: "efficiency", label: "Efficiency", sort_order: 1, active: true },
  { key: "financial", label: "Financial", sort_order: 2, active: true },
  { key: "service", label: "Service", sort_order: 3, active: true },
  { key: "risk", label: "Risk reduction", sort_order: 4, active: true },
  { key: "data", label: "Data", sort_order: 5, active: true },
  { key: "strategic", label: "Strategic", sort_order: 6, active: true },
];
export const DEFAULT_WAITING_DAYS = 7;
export const DEFAULT_GBP_PER_HOUR = 20;

export type SeedStep = {
  to: Status;
  daysAgo: number;
  by: UserKey;
  note?: string;
  decision?: DecisionKind; // writes a decision row with `note` as the reason
  reply?: string; // requester's reply when moving needs_details → submitted
};

export type SeedRequest = {
  title: string;
  description: string;
  area: SuTeam;
  who: UserKey;
  source: "front_door" | "hackathon";
  hackathon_name?: string;
  createdDaysAgo: number;
  frequency: Frequency;
  people: number;
  minutes: number;
  tools?: string;
  personal: YesNoUnsure;
  financial: YesNoUnsure;
  urgency?: string;
  sensitive?: boolean;
  category?: string;
  owner?: string;
  ownerTested?: boolean;
  dpia?: boolean;
  engineer?: UserKey;
  duplicateOf?: number; // index (0-based) into SEED_REQUESTS
  redirectedTo?: string;
  deferredForDays?: number; // review date this many days from today
  steps: SeedStep[];
  scores?: [number, number, number, number, number];
  rationale?: string;
  simpler?: string; // the "simpler answer exists?" check note
  notes?: { kind: "feasibility" | "progress"; body: string; daysAgo: number; by: UserKey }[];
  benefits?: {
    category: string;
    description: string;
    type: BenefitType;
    unit: BenefitUnit;
    amount: number | null;
    baseline?: string;
    daysAgo: number;
  }[];
};

const accept = (daysAgo: number, note = "Accepted into the backlog."): SeedStep => ({
  to: "backlog", daysAgo, by: "pm", decision: "accept", note,
});

export const SEED_REQUESTS: SeedRequest[] = [
  // 0 · closed
  {
    title: "Welcome Week event sign-up confirmations",
    description: "Welcome Week events are booked through an online form and staff send each confirmation email by hand from the events inbox. In the busiest week that is hundreds of emails.",
    area: "Events and Welcome", who: "req2", source: "front_door", createdDaysAgo: 120,
    frequency: "daily", people: 2, minutes: 45, tools: "Online booking form, shared events inbox",
    personal: "yes", financial: "no", category: "service", owner: "Events Coordinator (test)", ownerTested: true, dpia: true, engineer: "eng",
    scores: [3, 4, 5, 5, 5], rationale: "Simple, repeatable task with a clear owner.", simpler: "Checked whether the booking form can send confirmations itself: it cannot send reminders.",
    steps: [
      { to: "assessing", daysAgo: 118, by: "pm" },
      accept(115),
      { to: "in_progress", daysAgo: 110, by: "eng", note: "Building automatic confirmations and a same-day reminder." },
      { to: "business_testing", daysAgo: 100, by: "eng" },
      { to: "live", daysAgo: 95, by: "eng", note: "Live for the January welcome events." },
      { to: "measuring", daysAgo: 60, by: "pm" },
      { to: "closed", daysAgo: 7, by: "pm", note: "Benefits confirmed and reported to the panel." },
    ],
    benefits: [
      { category: "efficiency", description: "Staff time saved on confirmation emails", type: "estimated", unit: "hours_per_year", amount: 80, baseline: "45 min a day × 2 staff over the welcome periods", daysAgo: 115 },
      { category: "efficiency", description: "Staff time saved on confirmation emails", type: "actual", unit: "hours_per_year", amount: 90, baseline: "Time log for two welcome periods before and after", daysAgo: 30 },
      { category: "service", description: "Higher attendance after same-day reminders", type: "actual", unit: "text", amount: null, baseline: "Attendance compared with last year's sign-ups", daysAgo: 30 },
    ],
  },
  // 1 · measuring
  {
    title: "Advice Service appointment reminders",
    description: "Students often miss Advice Service appointments. An administrator checks the diary every afternoon and emails each student a reminder by hand, which takes about an hour a day.",
    area: "Advice Service", who: "req1", source: "front_door", createdDaysAgo: 90,
    frequency: "daily", people: 1, minutes: 60, tools: "Shared calendar, Outlook",
    personal: "yes", financial: "no", category: "efficiency", owner: "Advice Service Manager (test)", ownerTested: true, dpia: true, engineer: "eng",
    scores: [4, 5, 5, 4, 5], rationale: "High benefit and simple. Reminder text must not mention why the student booked.", simpler: "The calendar's own reminders cannot email students outside the organisation.",
    steps: [
      { to: "assessing", daysAgo: 88, by: "pm" },
      accept(85, "Accepted: high benefit, low complexity."),
      { to: "in_progress", daysAgo: 75, by: "eng" },
      { to: "business_testing", daysAgo: 60, by: "eng" },
      { to: "live", daysAgo: 50, by: "eng", note: "Reminders are now sent automatically the day before." },
      { to: "measuring", daysAgo: 20, by: "pm", note: "Measuring time saved and missed appointments over one term." },
    ],
    notes: [
      { kind: "feasibility", body: "Can read the diary through the calendar API; no case details are needed.", daysAgo: 86, by: "eng" },
      { kind: "progress", body: "Template approved by the Advice Service Manager.", daysAgo: 62, by: "eng" },
    ],
    benefits: [
      { category: "efficiency", description: "Admin time saved on reminders", type: "estimated", unit: "hours_per_year", amount: 230, baseline: "60 min a day × 230 working days", daysAgo: 85 },
      { category: "efficiency", description: "Admin time saved on reminders", type: "actual", unit: "hours_per_year", amount: 184, baseline: "Four weeks of time logs, scaled to a year", daysAgo: 10 },
      { category: "service", description: "Fewer missed advice appointments", type: "actual", unit: "text", amount: null, baseline: "Missed appointments down from about 1 in 6 to 1 in 12", daysAgo: 10 },
    ],
  },
  // 2 · live (hackathon)
  {
    title: "Volunteering hours logging",
    description: "Student volunteers email their hours and staff copy them into a spreadsheet for the volunteering awards. Totals are often wrong and chasing missing hours takes time.",
    area: "Volunteering", who: "req2", source: "hackathon", hackathon_name: "SU Hack Day, October", createdDaysAgo: 70,
    frequency: "weekly", people: 2, minutes: 90, tools: "Email, awards spreadsheet",
    personal: "yes", financial: "no", category: "data", owner: "Volunteering Coordinator (test)", ownerTested: true, dpia: true, engineer: "eng2",
    scores: [4, 4, 4, 4, 4], rationale: "Good hackathon idea; replaces a spreadsheet.", simpler: "A shared form alone would not total hours per volunteer.",
    steps: [
      { to: "assessing", daysAgo: 66, by: "pm" },
      accept(60),
      { to: "in_progress", daysAgo: 45, by: "eng2" },
      { to: "business_testing", daysAgo: 25, by: "eng2" },
      { to: "live", daysAgo: 12, by: "eng2", note: "Volunteers now log hours through a form; totals update automatically." },
    ],
    benefits: [
      { category: "efficiency", description: "Staff time saved logging hours", type: "estimated", unit: "hours_per_year", amount: 120, baseline: "90 min a week × 2 staff × 46 weeks, less checking time", daysAgo: 60 },
      { category: "data", description: "Accurate volunteering totals for awards", type: "estimated", unit: "text", amount: null, daysAgo: 60 },
    ],
  },
  // 3 · business testing
  {
    title: "Society funding claim checks",
    description: "Clubs and societies submit expense claims that Finance staff check against the grant rules by hand. Missing receipts and over-limit claims are often found late and sent back.",
    area: "Finance", who: "req2", source: "front_door", createdDaysAgo: 60,
    frequency: "weekly", people: 3, minutes: 120, tools: "Claim form, finance spreadsheet",
    personal: "no", financial: "yes", category: "risk", owner: "Finance Officer (test)", ownerTested: false, dpia: true, engineer: "eng",
    scores: [4, 4, 3, 3, 4], rationale: "Needs the current grant rules written down first.", simpler: "Asked whether a checklist would do: claims volume is too high.",
    steps: [
      { to: "assessing", daysAgo: 57, by: "pm" },
      accept(52, "Accepted. Finance to confirm the grant rules first."),
      { to: "in_progress", daysAgo: 40, by: "eng" },
      { to: "business_testing", daysAgo: 4, by: "eng", note: "Ready for the Finance Officer to test with last term's claims." },
    ],
    notes: [{ kind: "progress", body: "Rules engine covers 14 of 15 grant rules; the last one needs a person's judgement.", daysAgo: 6, by: "eng" }],
    benefits: [
      { category: "efficiency", description: "Staff time saved checking claims", type: "estimated", unit: "hours_per_year", amount: 150, baseline: "About 40 min saved per batch, 3 staff, weekly", daysAgo: 52 },
      { category: "risk", description: "Fewer claims paid outside the grant rules", type: "estimated", unit: "gbp_per_year", amount: 1200, baseline: "Value of claims corrected after payment last year", daysAgo: 52 },
    ],
  },
  // 4 · in progress (hackathon)
  {
    title: "SU shop low-stock alerts",
    description: "Popular items in the SU shop sell out before anyone notices. Staff check shelves at closing and reorder by email, so items are often missing for days.",
    area: "Commercial (Shop and Bar)", who: "req2", source: "hackathon", hackathon_name: "SU Hack Day, October", createdDaysAgo: 50,
    frequency: "daily", people: 2, minutes: 20, tools: "Till system export, email to suppliers",
    personal: "no", financial: "yes", category: "financial", owner: "Shop Manager (test)", ownerTested: false, dpia: true, engineer: "eng2",
    scores: [3, 4, 4, 4, 5], rationale: "Quick win from the hackathon.", simpler: "The till system has no alert feature in our licence.",
    steps: [
      { to: "assessing", daysAgo: 47, by: "pm" },
      accept(43),
      { to: "in_progress", daysAgo: 15, by: "eng2", note: "Reading the nightly till export." },
    ],
    benefits: [
      { category: "financial", description: "Fewer lost sales from empty shelves", type: "estimated", unit: "gbp_per_year", amount: 2500, baseline: "Lost sales on the 20 best-selling lines last term", daysAgo: 43 },
    ],
  },
  // 5 · backlog, SENSITIVE (only requester, PM and assigned engineer can open it)
  {
    title: "Draft replies for advisers to check",
    description: "Advisers write similar first replies to common housing and money enquiries. A tool that drafts a reply for the adviser to check and edit would save time while an adviser still decides what is sent.",
    area: "Advice Service", who: "req1", source: "front_door", createdDaysAgo: 30,
    frequency: "daily", people: 4, minutes: 20, tools: "Case management system, Word templates",
    personal: "yes", financial: "yes", sensitive: true, category: "service", engineer: "eng", dpia: false,
    scores: [4, 5, 3, 3, 4], rationale: "Strong benefit. Sensitive data: DPIA before any build; adviser always reviews.", simpler: "Templates exist but advisers still rewrite most of each reply.",
    steps: [
      { to: "assessing", daysAgo: 27, by: "pm" },
      accept(20, "Accepted, subject to a DPIA before work starts."),
    ],
    benefits: [
      { category: "efficiency", description: "Adviser time saved on first replies", type: "estimated", unit: "hours_per_year", amount: 260, baseline: "About 10 min saved × 4 advisers × 230 days ÷ 60 (rounded down)", daysAgo: 20 },
    ],
  },
  // 6 · backlog (DPIA not done yet → shows the gate)
  {
    title: "Summarise course rep feedback themes",
    description: "Course reps send feedback from many courses each term. The Student Voice team reads it all and groups it into themes by hand before meetings with the University.",
    area: "Student Voice and Representation", who: "req1", source: "front_door", createdDaysAgo: 25,
    frequency: "termly", people: 2, minutes: 900, tools: "Feedback form export, Excel",
    personal: "not_sure", financial: "no", category: "strategic", dpia: false,
    scores: [5, 3, 3, 4, 3], rationale: "Supports student voice priorities. Check whether feedback names students.", simpler: "Tried a word cloud: not good enough for meetings.",
    steps: [
      { to: "assessing", daysAgo: 22, by: "pm" },
      accept(14),
    ],
    benefits: [
      { category: "strategic", description: "Themes ready before University meetings", type: "estimated", unit: "text", amount: null, daysAgo: 14 },
      { category: "efficiency", description: "Staff time saved grouping feedback", type: "estimated", unit: "hours_per_year", amount: 60, baseline: "15 hours a term × 2 staff × 3 terms, half saved", daysAgo: 14 },
    ],
  },
  // 7 · assessing (hackathon)
  {
    title: "Elections candidate question assistant",
    description: "During SU elections, staff answer the same candidate questions about rules and deadlines many times. An assistant that answers from the published election rules could reduce routine emails.",
    area: "Membership and Elections", who: "req1", source: "hackathon", hackathon_name: "SU Hack Day, October", createdDaysAgo: 18,
    frequency: "yearly", people: 3, minutes: 1200, tools: "Elections inbox, rules document",
    personal: "no", financial: "no", category: "service",
    scores: [4, 3, 2, 3, 3], rationale: "Promising, but answers must always match the official rules.",
    steps: [{ to: "assessing", daysAgo: 15, by: "pm", note: "Scoping call booked with the Elections team." }],
    notes: [{ kind: "feasibility", body: "Could answer from the rules document only; needs a clear hand-off to staff for anything else.", daysAgo: 12, by: "eng" }],
  },
  // 8 · needs details, waiting more than the threshold (shows the stuck flag)
  {
    title: "Marketing content calendar from the events list",
    description: "Every week the marketing team copies the SU events list into a content calendar spreadsheet by hand and then writes social posts for each event.",
    area: "Marketing and Communications", who: "req1", source: "front_door", createdDaysAgo: 14,
    frequency: "weekly", people: 2, minutes: 120, tools: "Events list, content calendar spreadsheet",
    personal: "no", financial: "no",
    steps: [
      { to: "needs_details", daysAgo: 9, by: "pm", decision: "needs_details", note: "Where does the events list live today, and who updates it? Is it the same list as the website?" },
    ],
  },
  // 9 · submitted
  {
    title: "Staff rota swap requests",
    description: "Bar and shop staff ask to swap shifts by message. A supervisor checks each swap against the rota and updates the spreadsheet, and swaps are sometimes missed.",
    area: "HR and Operations", who: "req2", source: "front_door", createdDaysAgo: 2,
    frequency: "weekly", people: 3, minutes: 30, tools: "Rota spreadsheet, group chat",
    personal: "yes", financial: "no", urgency: "Before the busy start of next term.",
    steps: [],
  },
  // 10 · declined
  {
    title: "Automatic replies to advice cases",
    description: "We would like AI to reply to students' advice enquiries automatically with what they should do, without an adviser checking first.",
    area: "Advice Service", who: "req1", source: "front_door", createdDaysAgo: 45,
    frequency: "daily", people: 4, minutes: 30, personal: "yes", financial: "yes",
    scores: [2, 3, 2, 3, 2], rationale: "Risk too high without adviser review.", simpler: "A drafting tool with adviser review would meet most of the need.",
    steps: [
      { to: "assessing", daysAgo: 42, by: "pm" },
      { to: "declined", daysAgo: 38, by: "pm", decision: "decline", note: "Advice cases involve sensitive personal information and must be answered by a trained adviser. We suggest a tool that drafts replies for an adviser to check (now submitted as a separate idea)." },
    ],
  },
  // 11 · deferred
  {
    title: "Room booking clash checker for societies",
    description: "Societies book rooms through a shared spreadsheet and clashes are found on the day. A checker that flags clashes when a booking is added would avoid double bookings.",
    area: "Clubs and Societies", who: "req2", source: "front_door", createdDaysAgo: 35,
    frequency: "weekly", people: 1, minutes: 60, tools: "Shared booking spreadsheet",
    personal: "no", financial: "no", deferredForDays: 40,
    scores: [3, 3, 4, 4, 3], rationale: "Useful, but the University is replacing its room booking system next term.", simpler: "The new booking system may solve this itself.",
    steps: [
      { to: "assessing", daysAgo: 32, by: "pm" },
      { to: "deferred", daysAgo: 28, by: "pm", decision: "defer", note: "The University is replacing the room booking system next term. We will look again once we know whether it checks clashes itself." },
    ],
    benefits: [
      { category: "efficiency", description: "Less time sorting out clashes", type: "estimated", unit: "hours_per_year", amount: 30, baseline: "About 40 min a week", daysAgo: 30 },
    ],
  },
  // 12 · duplicate of #1 (its benefit must NOT be counted)
  {
    title: "Remind students about advice appointments",
    description: "Could we send students a text or email the day before their Advice Service appointment? Lots of appointments are missed.",
    area: "Advice Service", who: "req2", source: "front_door", createdDaysAgo: 40,
    frequency: "daily", people: 1, minutes: 60, personal: "yes", financial: "no", duplicateOf: 1,
    steps: [
      { to: "duplicate", daysAgo: 38, by: "pm", decision: "duplicate", note: "This is already being delivered as {ref:1} (Advice Service appointment reminders). Follow that request for updates." },
    ],
    benefits: [
      { category: "efficiency", description: "Recorded by mistake before the duplicate was spotted", type: "estimated", unit: "hours_per_year", amount: 150, daysAgo: 39 },
    ],
  },
  // 13 · redirected
  {
    title: "Fix the timetable export for course reps",
    description: "Course reps need their class timetable to plan meetings, but the University timetable export comes out in the wrong format.",
    area: "Other", who: "req1", source: "front_door", createdDaysAgo: 28,
    frequency: "termly", people: 1, minutes: 120, personal: "no", financial: "no", redirectedTo: "LSBU IT Services (timetabling)",
    steps: [
      { to: "redirected", daysAgo: 25, by: "pm", decision: "redirect", note: "The timetable system belongs to the University, so IT Services can fix the export at source. We have passed your request on with this reference." },
    ],
  },
  // 14 · advice given
  {
    title: "Turn election results into a chart",
    description: "After each election we draw the results chart by hand for the website. It takes a long time and mistakes have happened.",
    area: "Membership and Elections", who: "req2", source: "front_door", createdDaysAgo: 22,
    frequency: "yearly", people: 1, minutes: 240, tools: "Excel", personal: "no", financial: "no",
    steps: [
      { to: "advice_given", daysAgo: 19, by: "pm", decision: "advice_given", note: "No build needed: the results spreadsheet can make this chart itself. We have shared a short guide and a template with the Elections team." },
    ],
  },
];

/** Replaces {ref:N} (N = index into SEED_REQUESTS) with that request's reference. */
export const fillRefs = (text: string | undefined, refOf: (index: number) => string) =>
  text?.replace(/\{ref:(\d+)\}/g, (_, n) => refOf(Number(n)));

/** Days-ago → ISO timestamp, relative to now. */
export const daysAgoIso = (d: number, now = Date.now()) => new Date(now - d * 86_400_000).toISOString();
export const daysFromTodayDate = (d: number, now = Date.now()) =>
  new Date(now + d * 86_400_000).toISOString().slice(0, 10);
