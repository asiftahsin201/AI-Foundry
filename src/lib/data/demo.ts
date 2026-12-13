// DEMO MODE repository: an in-memory database with the same rules as the
// Supabase migrations, so every role sees and can change exactly what it
// would with the real database. Used when no Supabase project is configured.
// Data lives in server memory and resets when the server restarts.
// Never use demo mode for real data or for a shared deployment.
import { DELIVERY_STATUSES, type Status } from "@/lib/status";
import {
  CRITERIA_KEYS,
  VIEW_ALL_ROLES,
  type BenefitRow,
  type DecisionEntry,
  type DecisionKind,
  type HistoryEntry,
  type MessageEntry,
  type NoteEntry,
  type NotificationEntry,
  type OverviewRow,
  type Profile,
  type RequestDetail,
  type RequestListItem,
  type RequestRecord,
  type Score,
  type Settings,
  type Benefit,
} from "@/lib/types";
import {
  DEFAULT_BANDS,
  DEFAULT_CATEGORIES,
  DEFAULT_CRITERIA,
  DEFAULT_GBP_PER_HOUR,
  DEFAULT_WAITING_DAYS,
  DEMO_USERS,
  SEED_REQUESTS,
  daysAgoIso,
  daysFromTodayDate,
  fillRefs,
  type UserKey,
} from "@/lib/seed-data";
import { DEFAULT_STAGES } from "@/lib/status";
import {
  DECISION_FROM,
  benefitTotals,
  benefitTotalsByTeam,
  canTransition,
  decisionError,
  gateError,
  isDeliveryMove,
  priorityBand,
  referenceFor,
  similarity,
  weightedTotal,
  type Scores,
} from "@/lib/workflow";
import { DECISIONS } from "@/lib/types";
import type { Repo } from "./repo";

export const DEMO_COOKIE = "aif_demo_user";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "Foundry-Demo-2026!";

type DemoUser = Profile & { email: string; password: string };
type ScoreRow = Scores & {
  request_id: number;
  rationale: string | null;
  simpler_answer_checked: boolean;
  simpler_answer_note: string | null;
  weighted_total: number;
  max_total: number;
  scored_by: string;
  scored_at: string;
};

type Db = {
  users: DemoUser[];
  requests: RequestRecord[];
  history: (Omit<HistoryEntry, "changed_by_name"> & { request_id: number; changed_by: string | null })[];
  decisions: (Omit<DecisionEntry, "decided_by_name"> & { request_id: number; decided_by: string | null })[];
  messages: (Omit<MessageEntry, "author_name"> & { request_id: number; author_id: string | null })[];
  notes: (Omit<NoteEntry, "author_name"> & { request_id: number; author_id: string | null })[];
  scores: ScoreRow[];
  benefits: Benefit[];
  notifications: (NotificationEntry & { user_id: string })[];
  settings: Settings;
  seq: number;
};

// ---------- Building the demo database from the shared seed data ----------
function buildDb(): Db {
  const db: Db = {
    users: [], requests: [], history: [], decisions: [], messages: [], notes: [],
    scores: [], benefits: [], notifications: [],
    settings: {
      criteria: DEFAULT_CRITERIA.map((c) => ({ ...c })),
      bands: DEFAULT_BANDS.map((b) => ({ ...b })),
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      stages: Object.fromEntries(Object.entries(DEFAULT_STAGES).map(([k, v]) => [k, { ...v }])) as Settings["stages"],
      waiting_threshold_days: DEFAULT_WAITING_DAYS,
      gbp_per_hour: DEFAULT_GBP_PER_HOUR,
    },
    seq: 1000,
  };
  const uid: Record<UserKey, string> = {} as Record<UserKey, string>;
  DEMO_USERS.forEach((u, i) => {
    const id = `demo-${String(i + 1).padStart(2, "0")}-${u.key}`;
    uid[u.key] = id;
    db.users.push({ id, full_name: u.name, role: u.role, employee_id: u.employee_id, su_team: u.su_team, email: u.email, password: DEMO_PASSWORD });
  });
  const next = () => ++db.seq;
  const label = (s: Status) => db.settings.stages[s].label;

  SEED_REQUESTS.forEach((s, i) => {
    const id = i + 1;
    const reference = referenceFor(id);
    const last = s.steps.at(-1);
    const status: Status = last ? last.to : "submitted";
    const created = daysAgoIso(s.createdDaysAgo);
    const changed = last ? daysAgoIso(last.daysAgo) : created;
    db.requests.push({
      id, reference, title: s.title, description: s.description, business_area: s.area, source: s.source,
      frequency: s.frequency, people_count: s.people, minutes_each: s.minutes, tools_used: s.tools ?? null,
      personal_data: s.personal, financial_data: s.financial, urgency: s.urgency ?? null, attachment_name: null,
      sensitive: !!s.sensitive, category: s.category ?? null, business_owner: s.owner ?? null,
      business_owner_tested: !!s.ownerTested, dpia_completed: !!s.dpia,
      engineer_id: s.engineer ? uid[s.engineer] : null,
      duplicate_of: s.duplicateOf != null ? s.duplicateOf + 1 : null,
      redirected_to: s.redirectedTo ?? null,
      deferred_until: s.deferredForDays != null ? daysFromTodayDate(s.deferredForDays) : null,
      hackathon_name: s.hackathon_name ?? null, current_process: null, expected_benefit: null,
      requester_id: uid[s.who], status, created_at: created, updated_at: changed, status_changed_at: changed,
    });
    db.history.push({ id: next(), request_id: id, from_status: null, to_status: "submitted", note: "Request submitted", changed_by: uid[s.who], changed_at: created });
    db.notifications.push({ id: next(), user_id: uid[s.who], request_id: id, kind: "received", message: `We received your idea ${reference} “${s.title}”. The AI Foundry will review it and you can follow it under My requests.`, created_at: created, read_at: created });
    let from: Status = "submitted";
    for (const raw of s.steps) {
      const step = { ...raw, note: fillRefs(raw.note, (n) => referenceFor(n + 1)) };
      const at = daysAgoIso(step.daysAgo);
      if (step.decision) {
        db.decisions.push({ id: next(), request_id: id, decision: step.decision, reason: step.note ?? null, decided_by: uid[step.by], decided_at: at });
        if (step.decision === "needs_details" && step.note)
          db.messages.push({ id: next(), request_id: id, kind: "question", body: step.note, author_id: uid[step.by], created_at: at });
      }
      if (step.reply) db.messages.push({ id: next(), request_id: id, kind: "reply", body: step.reply, author_id: uid[s.who], created_at: at });
      db.history.push({ id: next(), request_id: id, from_status: from, to_status: step.to, note: step.note ?? null, changed_by: uid[step.by], changed_at: at });
      const kind = notifyKind(step.to);
      if (kind)
        db.notifications.push({
          id: next(), user_id: uid[s.who], request_id: id, kind,
          message: `${reference} “${s.title}” is now: ${label(step.to)}${step.note ? `. ${step.note}` : ""}`,
          created_at: at, read_at: step.daysAgo > 5 ? at : null,
        });
      from = step.to;
    }
    if (s.scores) {
      const scores = Object.fromEntries(CRITERIA_KEYS.map((k, j) => [k, s.scores![j]])) as Scores;
      const { total, max } = weightedTotal(scores, db.settings.criteria);
      db.scores.push({
        ...scores, request_id: id, rationale: s.rationale ?? null,
        simpler_answer_checked: !!s.simpler, simpler_answer_note: s.simpler ?? null,
        weighted_total: total, max_total: max, scored_by: uid.pm,
        scored_at: daysAgoIso(Math.max(s.createdDaysAgo - 3, 0)),
      });
    }
    for (const n of s.notes ?? [])
      db.notes.push({ id: next(), request_id: id, kind: n.kind, body: n.body, author_id: uid[n.by], created_at: daysAgoIso(n.daysAgo) });
    for (const b of s.benefits ?? [])
      db.benefits.push({
        id: next(), request_id: id, category: b.category, description: b.description, benefit_type: b.type,
        unit: b.unit, amount: b.amount, baseline_method: b.baseline ?? null, recorded_at: daysAgoIso(b.daysAgo).slice(0, 10),
      });
  });
  return db;
}

function notifyKind(to: Status): NotificationEntry["kind"] | null {
  if (to === "needs_details") return "needs_details";
  if (["backlog", "declined", "deferred", "duplicate", "redirected", "advice_given"].includes(to)) return "decision";
  if (to === "live") return "delivered";
  if (to === "submitted") return null;
  return "update";
}

const g = globalThis as unknown as { __aifDemoDb?: Db };
export function getDemoDb(): Db {
  return (g.__aifDemoDb ??= buildDb());
}
/** Used by tests: rebuild the demo data from scratch. */
export function resetDemoDb() {
  g.__aifDemoDb = buildDb();
}

// ---------- The repository ----------
type CookieStore = {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string, options?: Record<string, unknown>): void;
  delete(name: string): void;
};

export function createDemoRepo(cookies: CookieStore): Repo {
  const db = getDemoDb();
  const now = () => new Date().toISOString();
  const next = () => ++db.seq;
  const me = () => db.users.find((u) => u.id === cookies.get(DEMO_COOKIE)?.value);
  const nameOf = (id: string | null) => db.users.find((u) => u.id === id)?.full_name ?? null;
  const isPm = () => me()?.role === "project_manager";
  const isEng = () => me()?.role === "engineer";
  const viewAll = () => !!me() && VIEW_ALL_ROLES.includes(me()!.role);

  // Mirror of the "requests: who can read" policy.
  const canRead = (r: RequestRecord) => {
    const u = me();
    if (!u) return false;
    return r.requester_id === u.id || u.role === "project_manager"
      || (!r.sensitive && VIEW_ALL_ROLES.includes(u.role))
      || (r.sensitive && r.engineer_id === u.id);
  };
  // Mirror of the "PM or allocated engineer updates" policy.
  const canUpdate = (r: RequestRecord) => isPm() || (isEng() && r.engineer_id === me()?.id);
  const visible = () => db.requests.filter(canRead);
  const find = (id: number) => db.requests.find((r) => r.id === id && canRead(r));

  const notify = (user_id: string, request_id: number | null, kind: NotificationEntry["kind"], message: string) =>
    db.notifications.push({ id: next(), user_id, request_id, kind, message: message.slice(0, 600), created_at: now(), read_at: null });

  // Mirror of enforce_request_rules() + log_status_change().
  function setStatus(r: RequestRecord, to: Status, note: string | null): string | null {
    if (!canTransition(r.status, to)) return `A request cannot move from “${r.status}” to “${to}”.`;
    const u = me()!;
    if (r.status === "needs_details" && to === "submitted") {
      if (u.id !== r.requester_id && !isPm()) return "Only the requester can reply to this request.";
    } else if (isDeliveryMove(r.status, to)) {
      if (!(isPm() || (isEng() && r.engineer_id === u.id)))
        return "Only the project manager or the allocated engineer can move delivery stages.";
    } else if (!isPm()) return "Only the Digital Project Manager can record decisions.";
    const gate = gateError(r, to);
    if (gate) return gate;

    const from = r.status;
    r.status = to;
    r.status_changed_at = r.updated_at = now();
    db.history.push({ id: next(), request_id: r.id, from_status: from, to_status: to, note: note?.trim() || null, changed_by: u.id, changed_at: now() });
    const kind = notifyKind(to);
    if (kind)
      notify(r.requester_id, r.id, kind, `${r.reference} “${r.title}” is now: ${db.settings.stages[to].label}${note?.trim() ? `. ${note.trim()}` : ""}`);
    return null;
  }

  const listItem = (r: RequestRecord): RequestListItem => {
    const s = viewAll() ? db.scores.find((x) => x.request_id === r.id) : undefined;
    return {
      ...r,
      requester_name: nameOf(r.requester_id),
      engineer_name: nameOf(r.engineer_id),
      weighted_total: s?.weighted_total ?? null,
      max_total: s?.max_total ?? null,
    };
  };
  const byNewest = (a: RequestRecord, b: RequestRecord) => b.created_at.localeCompare(a.created_at);

  const repo: Repo = {
    mode: "demo",

    async currentProfile() {
      const u = me();
      if (!u) return null;
      const { password: _pw, ...profile } = u;
      void _pw;
      return profile;
    },

    async signIn(email, password) {
      const u = db.users.find((x) => x.email.toLowerCase() === email.toLowerCase());
      if (!u || u.password !== password) return "Email or password not recognised.";
      cookies.set(DEMO_COOKIE, u.id, { httpOnly: true, sameSite: "lax", path: "/" });
      return null;
    },

    async signUp(input) {
      if (db.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase()))
        return { error: "An account with this email already exists. Sign in instead." };
      const id = `demo-${next()}`;
      db.users.push({
        id, full_name: input.full_name, role: "requester", employee_id: input.employee_id || null,
        su_team: input.su_team, email: input.email, password: input.password,
      });
      cookies.set(DEMO_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/" });
      return {};
    },

    async signOut() {
      cookies.delete(DEMO_COOKIE);
    },

    async updateProfile(input) {
      const u = me();
      if (!u) return "Sign in first.";
      u.full_name = input.full_name;
      u.employee_id = input.employee_id;
      u.su_team = input.su_team;
      return null;
    },

    async settings() {
      return structuredClone(db.settings);
    },

    async saveSettings(input) {
      if (!isPm()) return "Only the Digital Project Manager can change settings.";
      for (const c of input.criteria) Object.assign(db.settings.criteria.find((x) => x.key === c.key)!, c);
      for (const b of input.bands) db.settings.bands.find((x) => x.key === b.key)!.min_score = b.min_score;
      for (const s of input.stages) db.settings.stages[s.key] = { label: s.label, help: s.help };
      for (const c of input.categories) Object.assign(db.settings.categories.find((x) => x.key === c.key)!, c);
      if (input.new_category) {
        if (db.settings.categories.some((c) => c.key === input.new_category!.key)) return "That category key already exists.";
        db.settings.categories.push({ ...input.new_category, sort_order: db.settings.categories.length + 1, active: true });
      }
      db.settings.waiting_threshold_days = input.waiting_threshold_days;
      db.settings.gbp_per_hour = input.gbp_per_hour;
      return null;
    },

    async myRequests() {
      const u = me();
      return db.requests.filter((r) => r.requester_id === u?.id).sort(byNewest).map(listItem);
    },

    async listRequests(statuses) {
      return visible().filter((r) => !statuses || statuses.includes(r.status)).sort(byNewest).map(listItem);
    },

    async overview(): Promise<OverviewRow[]> {
      if (!viewAll()) return [];
      return db.requests.map((r) => {
        const s = db.scores.find((x) => x.request_id === r.id);
        const readable = !r.sensitive || isPm() || r.engineer_id === me()?.id;
        return {
          id: r.id, reference: r.reference, title: readable ? r.title : "Confidential request", status: r.status,
          su_team: r.business_area, category: r.category, source: r.source,
          weighted_total: s?.weighted_total ?? null, max_total: s?.max_total ?? null,
          priority: s ? priorityBand(s.weighted_total, db.settings.bands)?.key ?? null : null,
          engineer_id: r.engineer_id, engineer_name: nameOf(r.engineer_id), sensitive: r.sensitive,
          restricted: !readable, created_at: r.created_at, status_changed_at: r.status_changed_at,
        };
      });
    },

    async getRequest(id): Promise<RequestDetail | null> {
      const r = find(id);
      if (!r) return null;
      const s = viewAll() ? db.scores.find((x) => x.request_id === id) : undefined;
      const original = r.duplicate_of ? db.requests.find((x) => x.id === r.duplicate_of) : undefined;
      const score: Score | null = s
        ? { ...s, scored_by_name: nameOf(s.scored_by) }
        : null;
      return {
        request: listItem(r),
        history: db.history.filter((h) => h.request_id === id).sort((a, b) => a.changed_at.localeCompare(b.changed_at))
          .map(({ changed_by, ...h }) => ({ ...h, changed_by_name: nameOf(changed_by) })),
        decisions: db.decisions.filter((d) => d.request_id === id)
          .map(({ decided_by, ...d }) => ({ ...d, decided_by_name: nameOf(decided_by) })),
        messages: db.messages.filter((m) => m.request_id === id)
          .map(({ author_id, ...m }) => ({ ...m, author_name: nameOf(author_id) })),
        notes: isPm() || isEng()
          ? db.notes.filter((n) => n.request_id === id).map(({ author_id, ...n }) => ({ ...n, author_name: nameOf(author_id) }))
          : null,
        score,
        benefits: db.benefits.filter((b) => b.request_id === id),
        original: original ? { id: original.id, reference: original.reference, title: original.sensitive && !canRead(original) ? "Confidential request" : original.title } : null,
      };
    },

    async similar(title) {
      if (!me()) return [];
      return db.requests
        .filter((r) => !r.sensitive && r.status !== "duplicate")
        .map((r) => ({ r, hits: similarity(title, r.title) }))
        .filter((x) => x.hits > 0)
        .sort((a, b) => b.hits - a.hits || b.r.id - a.r.id)
        .slice(0, 3)
        .map(({ r }) => ({ id: r.id, reference: r.reference, title: r.title, status: r.status }));
    },

    async createRequest(input) {
      const u = me();
      if (!u) return { error: "Sign in first." };
      const id = db.requests.reduce((m, r) => Math.max(m, r.id), 0) + 1;
      const t = now();
      const r: RequestRecord = {
        id, reference: referenceFor(id), title: input.title, description: input.description,
        business_area: input.business_area, source: "front_door", frequency: input.frequency,
        people_count: input.people_count, minutes_each: input.minutes_each, tools_used: input.tools_used,
        personal_data: input.personal_data, financial_data: input.financial_data, urgency: input.urgency,
        attachment_name: input.attachment_name, sensitive: input.sensitive, category: null,
        business_owner: input.business_owner, business_owner_tested: false, dpia_completed: false,
        engineer_id: null, duplicate_of: null, redirected_to: null, deferred_until: null, hackathon_name: null,
        current_process: null, expected_benefit: null, requester_id: u.id, status: "submitted",
        created_at: t, updated_at: t, status_changed_at: t,
      };
      db.requests.push(r);
      db.history.push({ id: next(), request_id: id, from_status: null, to_status: "submitted", note: "Request submitted", changed_by: u.id, changed_at: t });
      notify(u.id, id, "received", `We received your idea ${r.reference} “${r.title}”. The AI Foundry will review it and you can follow it under My requests.`);
      return { id, reference: r.reference };
    },

    async createHackathon(rows, hackathon_name) {
      if (!isPm()) return { error: "Only the Digital Project Manager can enter hackathon opportunities." };
      const u = me()!;
      for (const row of rows) {
        const id = db.requests.reduce((m, r) => Math.max(m, r.id), 0) + 1;
        const t = now();
        db.requests.push({
          id, reference: referenceFor(id), title: row.title, description: row.description, business_area: row.business_area,
          source: "hackathon", hackathon_name, frequency: null, people_count: null, minutes_each: null, tools_used: null,
          personal_data: "not_sure", financial_data: "not_sure", urgency: null, attachment_name: null, sensitive: false,
          category: null, business_owner: null, business_owner_tested: false, dpia_completed: false, engineer_id: null,
          duplicate_of: null, redirected_to: null, deferred_until: null, current_process: null, expected_benefit: null,
          requester_id: u.id, status: "submitted", created_at: t, updated_at: t, status_changed_at: t,
        });
        db.history.push({ id: next(), request_id: id, from_status: null, to_status: "submitted", note: `Entered from ${hackathon_name}`, changed_by: u.id, changed_at: t });
      }
      return { created: rows.length };
    },

    async reply(id, body) {
      const r = db.requests.find((x) => x.id === id);
      const u = me();
      if (!r || !u || r.requester_id !== u.id) return "Request not found.";
      if (r.status !== "needs_details") return "This request is not waiting for a reply.";
      if (body.trim().length < 2) return "Write your reply first.";
      db.messages.push({ id: next(), request_id: id, kind: "reply", body: body.trim().slice(0, 2000), author_id: u.id, created_at: now() });
      const err = setStatus(r, "submitted", "The requester replied with more details.");
      if (err) return err;
      for (const pm of db.users.filter((x) => x.role === "project_manager"))
        notify(pm.id, id, "reply", `${r.reference} “${r.title}”: the requester has replied.`);
      return null;
    },

    async saveAssessment(id, input) {
      const r = find(id);
      if (!r) return "Request not found.";
      if (!isPm()) return "Only the Digital Project Manager can assess and score requests.";
      if (input.category && !db.settings.categories.some((c) => c.key === input.category)) return "Choose a valid category.";
      if (input.engineer_id && !db.users.some((u) => u.id === input.engineer_id && u.role === "engineer")) return "Choose a valid engineer.";
      Object.assign(r, {
        category: input.category, business_owner: input.business_owner, sensitive: input.sensitive,
        engineer_id: input.engineer_id, updated_at: now(),
      });
      const { total, max } = weightedTotal(input.scores, db.settings.criteria);
      const row: ScoreRow = {
        ...input.scores, request_id: id, rationale: input.rationale, simpler_answer_checked: input.simpler_answer_checked,
        simpler_answer_note: input.simpler_answer_note, weighted_total: total, max_total: max, scored_by: me()!.id, scored_at: now(),
      };
      db.scores = db.scores.filter((s) => s.request_id !== id).concat(row);
      if (r.status === "submitted") return setStatus(r, "assessing", "Assessment started.");
      return null;
    },

    async recordDecision(id, input) {
      const r = find(id);
      if (!r) return "Request not found.";
      if (!isPm()) return "Only the Digital Project Manager can record decisions.";
      const s = db.scores.find((x) => x.request_id === id);
      const err = decisionError(input, { requestId: id, from: r.status, scored: !!s, simplerChecked: !!s?.simpler_answer_checked });
      if (err) return err;
      if (input.decision === "duplicate" && !db.requests.some((x) => x.id === input.duplicate_of)) return "Choose the original request this duplicates.";
      const to = DECISIONS[input.decision].to;
      // Check the move is possible before writing anything.
      if (!canTransition(r.status, to)) return `A request cannot move from “${r.status}” to “${to}”.`;
      const reason = input.reason.trim() || null;
      db.decisions.push({ id: next(), request_id: id, decision: input.decision as DecisionKind, reason, decided_by: me()!.id, decided_at: now() });
      if (input.decision === "needs_details" && reason)
        db.messages.push({ id: next(), request_id: id, kind: "question", body: reason, author_id: me()!.id, created_at: now() });
      if (input.decision === "defer") r.deferred_until = input.deferred_until ?? null;
      if (input.decision === "duplicate") r.duplicate_of = input.duplicate_of ?? null;
      if (input.decision === "redirect") r.redirected_to = input.redirected_to?.trim() || null;
      const note = (reason ?? "Accepted into the backlog.")
        + (input.decision === "defer" && input.deferred_until ? ` Review on ${new Date(input.deferred_until).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}.` : "");
      return setStatus(r, to, note);
    },

    async move(id, to, note) {
      const r = find(id);
      if (!r || !canUpdate(r)) return "Request not found, or you cannot change it.";
      if (!["assessing", "backlog", ...DELIVERY_STATUSES].includes(to)) return `Use a decision to move a request to “${to}”.`;
      if (to === "assessing" && !DECISION_FROM.concat("deferred").includes(r.status)) return "This request cannot go back to assessment.";
      return setStatus(r, to, note);
    },

    async saveDelivery(id, input) {
      const r = find(id);
      if (!r || !canUpdate(r)) return "Request not found, or you cannot change it.";
      r.business_owner = input.business_owner;
      r.business_owner_tested = input.business_owner_tested;
      r.dpia_completed = input.dpia_completed;
      if (input.engineer_id !== undefined) {
        if (!isPm()) return "Only the Digital Project Manager can allocate engineers.";
        r.engineer_id = input.engineer_id;
      }
      r.updated_at = now();
      return null;
    },

    async addNote(id, kind, body) {
      const r = find(id);
      if (!r || !(isPm() || isEng())) return "Only the AI Foundry team can add notes.";
      db.notes.push({ id: next(), request_id: id, kind, body: body.trim(), author_id: me()!.id, created_at: now() });
      return null;
    },

    async addBenefit(id, input) {
      const r = find(id);
      if (!r || !isPm()) return "Only the Digital Project Manager can record benefits.";
      if (!db.settings.categories.some((c) => c.key === input.category)) return "Choose a benefit category.";
      db.benefits.push({ id: next(), request_id: id, ...input });
      return null;
    },

    async deleteBenefit(benefitId) {
      if (!isPm()) return "Only the Digital Project Manager can remove benefits.";
      db.benefits = db.benefits.filter((b) => b.id !== benefitId);
      return null;
    },

    async engineers() {
      return db.users.filter((u) => u.role === "engineer").map((u) => ({ id: u.id, full_name: u.full_name }));
    },

    // Totals include sensitive requests (sums only), like the SQL views.
    async benefitTotals() {
      return viewAll() ? benefitTotals(db.benefits, db.requests) : [];
    },
    async benefitTotalsByTeam() {
      return viewAll() ? benefitTotalsByTeam(db.benefits, db.requests) : [];
    },

    async benefitRows(): Promise<BenefitRow[]> {
      const reqs = new Map(visible().map((r) => [r.id, r]));
      return db.benefits
        .filter((b) => reqs.has(b.request_id))
        .map((b) => {
          const r = reqs.get(b.request_id)!;
          return { ...b, reference: r.reference, title: r.title, su_team: r.business_area, request_status: r.status };
        })
        .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
    },

    async notifications() {
      const u = me();
      return db.notifications
        .filter((n) => n.user_id === u?.id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map(({ user_id: _u, ...n }) => (void _u, n));
    },

    async unreadCount() {
      const u = me();
      return db.notifications.filter((n) => n.user_id === u?.id && !n.read_at).length;
    },

    async markAllRead() {
      const u = me();
      for (const n of db.notifications) if (n.user_id === u?.id && !n.read_at) n.read_at = now();
    },

    async sendReminders() {
      if (!isPm()) return { error: "Only the Digital Project Manager can send reminders." };
      const cutoff = Date.now() - db.settings.waiting_threshold_days * 86_400_000;
      let count = 0;
      for (const r of db.requests) {
        if (r.status !== "needs_details" || new Date(r.status_changed_at).getTime() >= cutoff) continue;
        const recent = db.notifications.some((n) => n.request_id === r.id && n.kind === "reminder" && Date.now() - new Date(n.created_at).getTime() < 86_400_000);
        if (recent) continue;
        const days = Math.floor((Date.now() - new Date(r.status_changed_at).getTime()) / 86_400_000);
        notify(r.requester_id, r.id, "reminder", `Reminder: ${r.reference} “${r.title}” has been waiting for your reply for ${days} days.`);
        count++;
      }
      return { count };
    },
  };
  return repo;
}
