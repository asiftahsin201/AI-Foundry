// Business rules as plain functions (no database, no React), so they can be
// unit-tested and reused. The database enforces the same rules again in
// supabase/migrations/0003_workflow.sql: this file gives clear messages early,
// the database is the safety net. Keep the two in step.
import { ACTIVE_STATUSES, type Status } from "@/lib/status";
import {
  CRITERIA_KEYS,
  FREQUENCIES,
  SU_TEAMS,
  type Band,
  type Benefit,
  type BenefitTeamTotal,
  type BenefitTotal,
  type Criterion,
  type CriterionKey,
  type DecisionKind,
  type Frequency,
  type RequestRecord,
  type SuTeam,
  type YesNoUnsure,
} from "@/lib/types";

// ---------- Allowed moves (mirror of is_allowed_transition in SQL) ----------
export const TRANSITIONS: Record<Status, Status[]> = {
  submitted: ["assessing", "needs_details", "backlog", "declined", "deferred", "duplicate", "redirected", "advice_given"],
  needs_details: ["submitted", "assessing", "declined", "deferred", "duplicate", "redirected", "advice_given"],
  assessing: ["needs_details", "backlog", "declined", "deferred", "duplicate", "redirected", "advice_given"],
  deferred: ["assessing"],
  backlog: ["in_progress", "deferred", "declined"],
  in_progress: ["business_testing", "backlog", "deferred", "declined"],
  business_testing: ["live", "in_progress"],
  live: ["measuring"],
  measuring: ["closed"],
  declined: [],
  duplicate: [],
  redirected: [],
  advice_given: [],
  closed: [],
};

export const canTransition = (from: Status, to: Status) => TRANSITIONS[from].includes(to);

// Delivery moves an allocated engineer may make (everything else is the PM's).
const DELIVERY_MOVES: [Status, Status][] = [
  ["backlog", "in_progress"],
  ["in_progress", "business_testing"],
  ["in_progress", "backlog"],
  ["business_testing", "live"],
  ["business_testing", "in_progress"],
  ["live", "measuring"],
  ["measuring", "closed"],
];
export const isDeliveryMove = (from: Status, to: Status) =>
  DELIVERY_MOVES.some(([f, t]) => f === from && t === to);

// Next stages offered by the "Move" buttons (decisions are separate).
export function nextMoves(from: Status): Status[] {
  if (from === "submitted" || from === "needs_details" || from === "deferred") return ["assessing"];
  return DELIVERY_MOVES.filter(([f]) => f === from).map(([, t]) => t);
}

export const DECISION_FROM: Status[] = ["submitted", "needs_details", "assessing"];
// Pause or stop work that has already been accepted.
export const PAUSE_FROM: Status[] = ["backlog", "in_progress"];

export function decisionsAllowed(from: Status): DecisionKind[] {
  if (DECISION_FROM.includes(from)) {
    const all: DecisionKind[] = ["accept", "needs_details", "decline", "defer", "duplicate", "redirect", "advice_given"];
    return from === "needs_details" ? all.filter((d) => d !== "needs_details" && d !== "accept") : all;
  }
  if (PAUSE_FROM.includes(from)) return ["defer", "decline"];
  return [];
}

// ---------- Gates (rules 4 and 5) ----------
export const needsDpia = (r: Pick<RequestRecord, "personal_data" | "financial_data">) =>
  r.personal_data !== "no" || r.financial_data !== "no";

/** Returns an error message if the move is blocked by a gate, else null. */
export function gateError(
  r: Pick<RequestRecord, "personal_data" | "financial_data" | "dpia_completed" | "business_owner" | "business_owner_tested">,
  to: Status,
): string | null {
  if (to === "in_progress" && needsDpia(r) && !r.dpia_completed)
    return "Tick “DPIA completed” first: this request involves personal or financial data (or nobody is sure yet).";
  if (to === "live" && (!r.business_owner?.trim() || !r.business_owner_tested))
    return "Name the business owner and confirm they have tested the solution before it goes live.";
  return null;
}

// ---------- Decisions (rule 2) ----------
export type DecisionInput = {
  decision: DecisionKind;
  reason: string;
  deferred_until?: string | null;
  duplicate_of?: number | null;
  redirected_to?: string | null;
};

export function decisionError(
  input: DecisionInput,
  ctx: { requestId: number; from: Status; scored: boolean; simplerChecked: boolean },
): string | null {
  if (!decisionsAllowed(ctx.from).includes(input.decision))
    return "That decision is not available at this stage.";
  const reason = input.reason.trim();
  if (input.decision !== "accept" && reason.length < 5)
    return input.decision === "needs_details"
      ? "Write the question for the requester (at least 5 characters)."
      : "Give a reason (at least 5 characters). The requester will see it.";
  if (reason.length > 2000) return "Keep the reason under 2,000 characters.";
  if (input.decision === "accept" && !(ctx.scored && ctx.simplerChecked))
    return "Score the request and complete the “simpler answer” check before accepting it.";
  if (input.decision === "defer") {
    if (!input.deferred_until || !/^\d{4}-\d{2}-\d{2}$/.test(input.deferred_until))
      return "Give a date to look at the request again.";
  }
  if (input.decision === "duplicate" && (!input.duplicate_of || input.duplicate_of === ctx.requestId))
    return "Choose the original request this duplicates.";
  if (input.decision === "redirect" && !input.redirected_to?.trim())
    return "Name the team the request is being passed to.";
  return null;
}

// ---------- Scoring (§5) ----------
export type Scores = Record<CriterionKey, number>;

export function weightedTotal(scores: Scores, criteria: Pick<Criterion, "key" | "weight">[]) {
  let total = 0;
  let max = 0;
  for (const c of criteria) {
    total += (scores[c.key] ?? 0) * c.weight;
    max += 5 * c.weight;
  }
  return { total, max };
}

export function priorityBand(total: number, bands: Band[]): Band | null {
  return [...bands].sort((a, b) => b.min_score - a.min_score).find((b) => total >= b.min_score) ?? null;
}

export function validScores(raw: Record<string, unknown>): Scores | null {
  const out = {} as Scores;
  for (const k of CRITERIA_KEYS) {
    const v = Number(raw[k]);
    if (!Number.isInteger(v) || v < 1 || v > 5) return null;
    out[k] = v;
  }
  return out;
}

// ---------- Benefits (§6) ----------
/** Efficiency helper: (minutes before − minutes after) × times a year × people → hours a year. */
export function efficiencyHours(minutesBefore: number, minutesAfter: number, timesPerYear: number, people: number) {
  const saved = Math.max(0, minutesBefore - minutesAfter);
  return Math.round(((saved * timesPerYear * people) / 60) * 10) / 10;
}

export const timesPerYear = (f: Frequency) => FREQUENCIES[f].perYear;

/**
 * Totals by category, type and unit. Never mixes estimated and actual,
 * leaves out benefits of duplicate requests, and does not add text-only
 * benefits into the total (they are counted as entries only).
 */
export function benefitTotals(
  benefits: Benefit[],
  requests: Pick<RequestRecord, "id" | "status" | "business_area">[],
): BenefitTotal[] {
  const status = new Map(requests.map((r) => [r.id, r.status]));
  const map = new Map<string, BenefitTotal>();
  for (const b of benefits) {
    if (!status.has(b.request_id) || status.get(b.request_id) === "duplicate") continue;
    const key = `${b.category}|${b.benefit_type}|${b.unit}`;
    const t = map.get(key) ?? { category: b.category, benefit_type: b.benefit_type, unit: b.unit, total: null, entries: 0 };
    t.entries += 1;
    if (b.unit !== "text" && b.amount != null) t.total = (t.total ?? 0) + Number(b.amount);
    map.set(key, t);
  }
  return [...map.values()];
}

export function benefitTotalsByTeam(
  benefits: Benefit[],
  requests: Pick<RequestRecord, "id" | "status" | "business_area">[],
): BenefitTeamTotal[] {
  const byId = new Map(requests.map((r) => [r.id, r]));
  const map = new Map<string, BenefitTeamTotal>();
  for (const b of benefits) {
    const r = byId.get(b.request_id);
    if (!r || r.status === "duplicate") continue;
    const key = `${r.business_area}|${b.benefit_type}|${b.unit}`;
    const t = map.get(key) ?? { su_team: r.business_area, benefit_type: b.benefit_type, unit: b.unit, total: null, entries: 0 };
    t.entries += 1;
    if (b.unit !== "text" && b.amount != null) t.total = (t.total ?? 0) + Number(b.amount);
    map.set(key, t);
  }
  return [...map.values()];
}

/** Sum of one type and unit across totals (estimated and actual stay apart). */
export function sumTotals(
  totals: { benefit_type: string; unit: string; total: number | null }[],
  type: "estimated" | "actual",
  unit: "hours_per_year" | "gbp_per_year",
) {
  return totals
    .filter((t) => t.benefit_type === type && t.unit === unit)
    .reduce((acc, t) => acc + Number(t.total ?? 0), 0);
}

// ---------- Waiting and stuck (rule 3) ----------
export function daysSince(iso: string, now: Date = new Date()) {
  return Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000));
}

export function isStuck(r: { status: Status; status_changed_at: string }, thresholdDays: number, now = new Date()) {
  return ACTIVE_STATUSES.includes(r.status) && daysSince(r.status_changed_at, now) > thresholdDays;
}

// ---------- Duplicate hint (§4) ----------
const STOP_WORDS = new Set([
  "with", "from", "that", "this", "have", "into", "more", "less", "make",
  "automatic", "automate", "automated", "better", "faster", "easier", "request", "requests",
]);

export function titleWords(title: string) {
  return [...new Set(title.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP_WORDS.has(w)))];
}

/** Same simple text match as similar_requests() in SQL: count shared words. */
export function similarity(query: string, title: string) {
  const t = title.toLowerCase();
  return titleWords(query).filter((w) => t.includes(w)).length;
}

// ---------- Intake validation (§4) ----------
export type IntakeValues = {
  title: string;
  description: string;
  business_area: string;
  frequency: string;
  people_count: string;
  time_amount: string;
  time_unit: string;
  tools_used: string;
  personal_data: string;
  financial_data: string;
  business_owner: string;
  urgency: string;
  attachment_name: string;
  sensitive: string;
};

export type IntakeClean = {
  title: string;
  description: string;
  business_area: SuTeam;
  frequency: Frequency;
  people_count: number;
  minutes_each: number;
  tools_used: string | null;
  personal_data: YesNoUnsure;
  financial_data: YesNoUnsure;
  business_owner: string | null;
  urgency: string | null;
  attachment_name: string | null;
  sensitive: boolean;
};

export type IntakeErrors = Partial<Record<keyof IntakeValues, string>>;

const YNU = ["yes", "no", "not_sure"];

export function validateIntake(v: IntakeValues): { errors: IntakeErrors; clean: IntakeClean | null } {
  const e: IntakeErrors = {};
  const title = v.title.trim();
  const description = v.description.trim();
  if (title.length < 5 || title.length > 120) e.title = "Give your idea a title between 5 and 120 characters.";
  if (description.length < 20 || description.length > 2000)
    e.description = "Describe what happens today in 20 to 2,000 characters.";
  if (!(SU_TEAMS as readonly string[]).includes(v.business_area)) e.business_area = "Choose your Students’ Union team.";
  if (!(v.frequency in FREQUENCIES)) e.frequency = "Choose how often the task happens.";
  const people = Number(v.people_count);
  if (!v.people_count.trim() || !Number.isInteger(people) || people < 1 || people > 10000)
    e.people_count = "Enter how many people do the task, as a whole number from 1.";
  const amount = Number(v.time_amount);
  if (!v.time_amount.trim() || !Number.isFinite(amount) || amount <= 0)
    e.time_amount = "Enter roughly how long it takes each time, more than 0.";
  else if (v.time_unit !== "minutes" && v.time_unit !== "hours") e.time_amount = "Choose minutes or hours.";
  const minutes = v.time_unit === "hours" ? amount * 60 : amount;
  if (!e.time_amount && minutes > 100000) e.time_amount = "That is longer than we can record. Check the number.";
  if (!YNU.includes(v.personal_data)) e.personal_data = "Tell us whether personal data is involved (choose Not sure if you don’t know).";
  if (!YNU.includes(v.financial_data)) e.financial_data = "Tell us whether financial data is involved (choose Not sure if you don’t know).";
  if (v.tools_used.length > 1000) e.tools_used = "Keep this under 1,000 characters.";
  if (v.business_owner.length > 120) e.business_owner = "Keep this under 120 characters.";
  if (v.urgency.length > 500) e.urgency = "Keep this under 500 characters.";

  if (Object.keys(e).length) return { errors: e, clean: null };
  return {
    errors: {},
    clean: {
      title,
      description,
      business_area: v.business_area as SuTeam,
      frequency: v.frequency as Frequency,
      people_count: people,
      minutes_each: Math.round(minutes * 10) / 10,
      tools_used: v.tools_used.trim() || null,
      personal_data: v.personal_data as YesNoUnsure,
      financial_data: v.financial_data as YesNoUnsure,
      business_owner: v.business_owner.trim() || null,
      urgency: v.urgency.trim() || null,
      attachment_name: v.attachment_name.trim().slice(0, 200) || null,
      sensitive: v.sensitive === "on" || v.sensitive === "true",
    },
  };
}

/** Rough hours a year the task takes today (shown to help scoring). */
export function currentHoursPerYear(r: Pick<RequestRecord, "frequency" | "people_count" | "minutes_each">) {
  if (!r.frequency || !r.people_count || !r.minutes_each) return null;
  return efficiencyHours(Number(r.minutes_each), 0, timesPerYear(r.frequency), r.people_count);
}

export function referenceFor(id: number) {
  return `AF-${id < 1000 ? String(id).padStart(3, "0") : String(id)}`;
}
