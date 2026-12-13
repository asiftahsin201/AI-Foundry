// The one interface pages and server actions use to read and change data.
// Two implementations:
//   supabase.ts – the real one: Postgres + Row Level Security (RLS) decide
//                 who sees and changes what.
//   demo.ts     – DEMO MODE: an in-memory copy with the same rules, used when
//                 no Supabase project is configured (local clicking-through and
//                 screenshots only; data resets when the server restarts).
// Every method acts as the signed-in user. Mutations return an error message
// (string) or null when they succeed.
import type { Status } from "@/lib/status";
import type { DecisionInput, IntakeClean, Scores } from "@/lib/workflow";
import type {
  Benefit,
  BenefitRow,
  BenefitTeamTotal,
  BenefitTotal,
  BenefitType,
  BenefitUnit,
  Criterion,
  Band,
  NotificationEntry,
  OverviewRow,
  Profile,
  RequestDetail,
  RequestListItem,
  Settings,
  SimilarRequest,
  SuTeam,
} from "@/lib/types";

export type SignUpInput = {
  full_name: string;
  email: string;
  password: string;
  employee_id: string;
  su_team: SuTeam;
};

export type AssessmentInput = {
  category: string | null;
  business_owner: string | null;
  sensitive: boolean;
  engineer_id: string | null;
  scores: Scores;
  rationale: string | null;
  simpler_answer_checked: boolean;
  simpler_answer_note: string | null;
};

export type DeliveryInput = {
  business_owner: string | null;
  business_owner_tested: boolean;
  dpia_completed: boolean;
  engineer_id?: string | null; // PM only
};

export type BenefitInput = {
  category: string;
  description: string;
  benefit_type: BenefitType;
  unit: BenefitUnit;
  amount: number | null;
  baseline_method: string | null;
  recorded_at: string;
};

export type HackathonRow = {
  title: string;
  description: string;
  business_area: SuTeam;
};

export type SettingsInput = {
  criteria: Pick<Criterion, "key" | "label" | "guidance" | "weight">[];
  bands: Pick<Band, "key" | "min_score">[];
  stages: { key: Status; label: string; help: string }[];
  categories: { key: string; label: string; active: boolean }[];
  new_category: { key: string; label: string } | null;
  waiting_threshold_days: number;
  gbp_per_hour: number;
};

export type CreateResult = { id: number; reference: string } | { error: string };

export interface Repo {
  readonly mode: "supabase" | "demo";

  // Auth
  currentProfile(): Promise<Profile | null>;
  signIn(email: string, password: string): Promise<string | null>;
  signUp(input: SignUpInput): Promise<{ error?: string; needsConfirmation?: boolean }>;
  signOut(): Promise<void>;
  updateProfile(input: { full_name: string; employee_id: string | null; su_team: SuTeam | null }): Promise<string | null>;

  // Settings
  settings(): Promise<Settings>;
  saveSettings(input: SettingsInput): Promise<string | null>;

  // Requests
  myRequests(): Promise<RequestListItem[]>;
  listRequests(statuses?: Status[]): Promise<RequestListItem[]>;
  overview(): Promise<OverviewRow[]>;
  getRequest(id: number): Promise<RequestDetail | null>;
  similar(title: string): Promise<SimilarRequest[]>;
  createRequest(input: IntakeClean): Promise<CreateResult>;
  createHackathon(rows: HackathonRow[], hackathon_name: string): Promise<{ created: number } | { error: string }>;
  reply(id: number, body: string): Promise<string | null>;
  saveAssessment(id: number, input: AssessmentInput): Promise<string | null>;
  recordDecision(id: number, input: DecisionInput): Promise<string | null>;
  move(id: number, to: Status, note: string | null): Promise<string | null>;
  saveDelivery(id: number, input: DeliveryInput): Promise<string | null>;
  addNote(id: number, kind: "feasibility" | "progress", body: string): Promise<string | null>;
  addBenefit(id: number, input: BenefitInput): Promise<string | null>;
  deleteBenefit(benefitId: number): Promise<string | null>;
  engineers(): Promise<{ id: string; full_name: string }[]>;

  // Benefits and dashboards
  benefitTotals(): Promise<BenefitTotal[]>;
  benefitTotalsByTeam(): Promise<BenefitTeamTotal[]>;
  benefitRows(): Promise<BenefitRow[]>;

  // Notifications
  notifications(): Promise<NotificationEntry[]>;
  unreadCount(): Promise<number>;
  markAllRead(): Promise<void>;
  sendReminders(): Promise<{ count: number } | { error: string }>;
}

export type { Benefit };
