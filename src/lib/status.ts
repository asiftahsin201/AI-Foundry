// Statuses in plain words, from one place (REQUIREMENTS.md §3).
// The keys must match the check constraint in supabase/migrations/0003_workflow.sql.
// Labels and help text here are the defaults; the project manager can change
// them in Settings (the `stages` table), and pages use the settings version.

export const STATUSES = [
  "submitted",
  "needs_details",
  "assessing",
  "declined",
  "deferred",
  "duplicate",
  "redirected",
  "advice_given",
  "backlog",
  "in_progress",
  "business_testing",
  "live",
  "measuring",
  "closed",
] as const;
export type Status = (typeof STATUSES)[number];

export const isStatus = (v: unknown): v is Status =>
  typeof v === "string" && (STATUSES as readonly string[]).includes(v);

export type StageText = { label: string; help: string };

export const DEFAULT_STAGES: Record<Status, StageText> = {
  submitted: { label: "Submitted", help: "We have your idea. The AI Foundry will look at it soon." },
  needs_details: { label: "Needs your reply", help: "The AI Foundry has asked you a question. Reply so they can carry on." },
  assessing: { label: "Being assessed", help: "The AI Foundry is scoping your idea with you and scoring it against its five criteria." },
  declined: { label: "Not taken forward", help: "The AI Foundry has decided not to take this forward. The reason is shown below." },
  deferred: { label: "On hold", help: "The AI Foundry will look at this again later. The reason and review date are shown below." },
  duplicate: { label: "Already requested", help: "Someone has already asked for this. Follow the original request instead." },
  redirected: { label: "Passed to another team", help: "Another team is better placed to help. The team is named below." },
  advice_given: { label: "Solved with advice", help: "This can be solved without building anything. The advice is shown below." },
  backlog: { label: "Accepted", help: "Your idea has been accepted and is waiting for an engineer." },
  in_progress: { label: "Being built", help: "An AI Foundry engineer is building a solution." },
  business_testing: { label: "Being tested", help: "The solution is ready and the business owner is testing it." },
  live: { label: "Live", help: "The solution is in use. The AI Foundry will check what it has saved." },
  measuring: { label: "Measuring benefits", help: "The AI Foundry is measuring the benefits the solution delivers." },
  closed: { label: "Complete", help: "This request is complete and its benefits have been recorded." },
};

// Groups used by filters, tiles and dashboards.
export const INTAKE_STATUSES: Status[] = ["submitted", "needs_details", "assessing"];
export const OUTCOME_STATUSES: Status[] = ["declined", "deferred", "duplicate", "redirected", "advice_given"];
export const DELIVERY_STATUSES: Status[] = ["backlog", "in_progress", "business_testing", "live", "measuring", "closed"];
export const IN_PROGRESS_STATUSES: Status[] = ["backlog", "in_progress", "business_testing"];
export const DELIVERED_STATUSES: Status[] = ["live", "measuring", "closed"];
// Pipeline order for boards and stage counts.
export const PIPELINE_ORDER: Status[] = [
  "submitted", "needs_details", "assessing", "backlog", "in_progress",
  "business_testing", "live", "measuring", "closed",
];
// Stages where something should keep moving; used for the "stuck" flag.
export const ACTIVE_STATUSES: Status[] = [
  "submitted", "needs_details", "assessing", "backlog", "in_progress", "business_testing",
];

// Requester-facing filters on My requests.
export const REQUESTER_FILTERS = {
  all: { label: "All", statuses: [...STATUSES] as Status[] },
  needs_reply: { label: "Needs my reply", statuses: ["needs_details"] as Status[] },
  review: { label: "Being reviewed", statuses: ["submitted", "assessing"] as Status[] },
  in_progress: { label: "In progress", statuses: IN_PROGRESS_STATUSES },
  completed: { label: "Completed", statuses: DELIVERED_STATUSES },
  outcome: { label: "Closed without a build", statuses: OUTCOME_STATUSES },
} as const;
export type RequesterFilter = keyof typeof REQUESTER_FILTERS;

// Colour family for each badge. The label is always shown as text too, so
// status is never shown by colour alone (WCAG 1.4.1).
export type Tone = "grey" | "pink" | "lilac" | "purple" | "yellow" | "green" | "red" | "blue";
export const STATUS_TONE: Record<Status, Tone> = {
  submitted: "grey",
  needs_details: "pink",
  assessing: "blue",
  declined: "red",
  deferred: "yellow",
  duplicate: "grey",
  redirected: "grey",
  advice_given: "green",
  backlog: "yellow",
  in_progress: "lilac",
  business_testing: "lilac",
  live: "green",
  measuring: "green",
  closed: "green",
};
