// Shared types and fixed lists. Keep these in step with supabase/migrations.
import type { Status } from "@/lib/status";
export type { Status } from "@/lib/status";

export type Role = "requester" | "engineer" | "project_manager" | "panel";

export const ROLE_LABELS: Record<Role, string> = {
  requester: "Students’ Union staff member",
  engineer: "AI Foundry Engineer",
  project_manager: "Digital Project Manager",
  panel: "Finance and Infrastructure Panel",
};

// Roles that can see every (non-sensitive) request.
export const VIEW_ALL_ROLES: Role[] = ["engineer", "project_manager", "panel"];
// Roles that work on requests (feasibility notes, delivery stages).
export const MANAGE_ROLES: Role[] = ["engineer", "project_manager"];
export const FOUNDRY_ROLES: Role[] = ["engineer", "project_manager", "panel"];

// Students' Union teams. Example teams for the prototype: confirm the real
// names with the client and keep them in step with 0002/0003 migrations.
export const SU_TEAMS = [
  "Advice Service",
  "Student Voice and Representation",
  "Clubs and Societies",
  "Volunteering",
  "Events and Welcome",
  "Marketing and Communications",
  "Membership and Elections",
  "Commercial (Shop and Bar)",
  "Finance",
  "HR and Operations",
  "Other",
] as const;
export type SuTeam = (typeof SU_TEAMS)[number];
export const isSuTeam = (v: unknown): v is SuTeam =>
  typeof v === "string" && (SU_TEAMS as readonly string[]).includes(v);

export type Source = "front_door" | "hackathon";
export const SOURCE_LABELS: Record<Source, string> = {
  front_door: "Digital Front Door",
  hackathon: "Hackathon",
};

export const FREQUENCIES = {
  daily: { label: "Daily", perYear: 230 },
  weekly: { label: "Weekly", perYear: 46 },
  monthly: { label: "Monthly", perYear: 12 },
  termly: { label: "Termly", perYear: 3 },
  yearly: { label: "Yearly", perYear: 1 },
} as const;
export type Frequency = keyof typeof FREQUENCIES;

export type YesNoUnsure = "yes" | "no" | "not_sure";
export const YES_NO_UNSURE: Record<YesNoUnsure, string> = { yes: "Yes", no: "No", not_sure: "Not sure" };

export type BenefitType = "estimated" | "actual";
export type BenefitUnit = "hours_per_year" | "gbp_per_year" | "text";
export const UNIT_LABELS: Record<BenefitUnit, string> = {
  hours_per_year: "hours a year",
  gbp_per_year: "£ a year",
  text: "described in words",
};

export type DecisionKind =
  | "accept"
  | "needs_details"
  | "decline"
  | "defer"
  | "duplicate"
  | "redirect"
  | "advice_given";

export const DECISIONS: Record<DecisionKind, { label: string; to: Status; reasonLabel: string }> = {
  accept: { label: "Accept to backlog", to: "backlog", reasonLabel: "Note for the requester (optional)" },
  needs_details: { label: "Ask for more details", to: "needs_details", reasonLabel: "Your question for the requester" },
  decline: { label: "Decline", to: "declined", reasonLabel: "Reason (the requester will see this)" },
  defer: { label: "Defer", to: "deferred", reasonLabel: "Reason (the requester will see this)" },
  duplicate: { label: "Mark as duplicate", to: "duplicate", reasonLabel: "Reason (the requester will see this)" },
  redirect: { label: "Redirect to another team", to: "redirected", reasonLabel: "Reason (the requester will see this)" },
  advice_given: { label: "Advice given (no build)", to: "advice_given", reasonLabel: "The advice (the requester will see this)" },
};

export const CRITERIA_KEYS = [
  "strategic_alignment",
  "benefit_potential",
  "complexity",
  "resource_requirements",
  "speed_to_value",
] as const;
export type CriterionKey = (typeof CRITERIA_KEYS)[number];

// ---------- Settings (from the settings tables) ----------
export type Criterion = { key: CriterionKey; label: string; guidance: string; weight: number; sort_order: number };
export type Band = { key: "high" | "medium" | "low"; label: string; min_score: number };
export type Category = { key: string; label: string; sort_order: number; active: boolean };
export type Settings = {
  criteria: Criterion[];
  bands: Band[];
  categories: Category[];
  stages: Record<Status, { label: string; help: string }>;
  waiting_threshold_days: number;
  gbp_per_hour: number;
};

// ---------- Records ----------
export type Profile = {
  id: string;
  full_name: string;
  role: Role;
  employee_id: string | null;
  su_team: SuTeam | null;
  email?: string | null;
};

export type RequestRecord = {
  id: number;
  reference: string;
  title: string;
  description: string;
  business_area: SuTeam;
  source: Source;
  frequency: Frequency | null;
  people_count: number | null;
  minutes_each: number | null;
  tools_used: string | null;
  personal_data: YesNoUnsure;
  financial_data: YesNoUnsure;
  urgency: string | null;
  attachment_name: string | null;
  sensitive: boolean;
  category: string | null;
  business_owner: string | null;
  business_owner_tested: boolean;
  dpia_completed: boolean;
  engineer_id: string | null;
  duplicate_of: number | null;
  redirected_to: string | null;
  deferred_until: string | null;
  hackathon_name: string | null;
  current_process: string | null;
  expected_benefit: string | null;
  requester_id: string;
  status: Status;
  created_at: string;
  updated_at: string;
  status_changed_at: string;
};

export type RequestListItem = RequestRecord & {
  requester_name: string | null;
  engineer_name: string | null;
  weighted_total: number | null;
  max_total: number | null;
};

export type HistoryEntry = {
  id: number;
  from_status: Status | null;
  to_status: Status;
  note: string | null;
  changed_by_name: string | null;
  changed_at: string;
};

export type DecisionEntry = {
  id: number;
  decision: DecisionKind;
  reason: string | null;
  decided_by_name: string | null;
  decided_at: string;
};

export type MessageEntry = {
  id: number;
  kind: "question" | "reply";
  body: string;
  author_name: string | null;
  created_at: string;
};

export type NoteEntry = {
  id: number;
  kind: "feasibility" | "progress";
  body: string;
  author_name: string | null;
  created_at: string;
};

export type Score = Record<CriterionKey, number> & {
  rationale: string | null;
  simpler_answer_checked: boolean;
  simpler_answer_note: string | null;
  weighted_total: number;
  max_total: number;
  scored_at: string;
  scored_by_name: string | null;
};

export type Benefit = {
  id: number;
  request_id: number;
  category: string;
  description: string;
  benefit_type: BenefitType;
  unit: BenefitUnit;
  amount: number | null;
  baseline_method: string | null;
  recorded_at: string;
};

export type BenefitRow = Benefit & { reference: string; title: string; su_team: SuTeam; request_status: Status };

export type RequestDetail = {
  request: RequestListItem;
  history: HistoryEntry[];
  decisions: DecisionEntry[];
  messages: MessageEntry[];
  notes: NoteEntry[] | null; // null when the reader may not see notes
  score: Score | null; // null for requesters, or not scored yet
  benefits: Benefit[];
  original: { id: number; reference: string; title: string } | null; // for duplicates
};

export type OverviewRow = {
  id: number;
  reference: string;
  title: string;
  status: Status;
  su_team: SuTeam;
  category: string | null;
  source: Source;
  weighted_total: number | null;
  max_total: number | null;
  priority: Band["key"] | null;
  engineer_id: string | null;
  engineer_name: string | null;
  sensitive: boolean;
  restricted: boolean; // true when the reader may not open it
  created_at: string;
  status_changed_at: string;
};

export type BenefitTotal = {
  category: string;
  benefit_type: BenefitType;
  unit: BenefitUnit;
  total: number | null;
  entries: number;
};
export type BenefitTeamTotal = {
  su_team: SuTeam;
  benefit_type: BenefitType;
  unit: BenefitUnit;
  total: number | null;
  entries: number;
};

export type NotificationEntry = {
  id: number;
  request_id: number | null;
  kind: "received" | "decision" | "needs_details" | "delivered" | "reminder" | "reply" | "update";
  message: string;
  created_at: string;
  read_at: string | null;
};

export type SimilarRequest = { id: number; reference: string; title: string; status: Status };
