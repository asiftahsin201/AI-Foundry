// The real repository: Supabase Postgres. Row Level Security and the
// functions in supabase/migrations/0003_workflow.sql enforce every rule, so
// this file mostly shapes the data for the pages.
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_STAGES, STATUSES, type Status } from "@/lib/status";
import type {
  Band,
  Benefit,
  BenefitRow,
  BenefitTeamTotal,
  BenefitTotal,
  Category,
  Criterion,
  NotificationEntry,
  OverviewRow,
  Profile,
  RequestDetail,
  RequestListItem,
  Settings,
  SimilarRequest,
} from "@/lib/types";
import type { Repo } from "./repo";

const REQUEST_SELECT =
  "*, requester:profiles!requests_requester_id_fkey(full_name), engineer:profiles!requests_engineer_id_fkey(full_name), triage_scores(weighted_total, max_total)";

type Named = { full_name: string } | null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = Record<string, any>;

function toListItem(row: Raw): RequestListItem {
  const { requester, engineer, triage_scores, ...r } = row;
  const score = Array.isArray(triage_scores) ? triage_scores[0] : triage_scores;
  return {
    ...(r as RequestListItem),
    minutes_each: r.minutes_each == null ? null : Number(r.minutes_each),
    requester_name: (requester as Named)?.full_name ?? null,
    engineer_name: (engineer as Named)?.full_name ?? null,
    weighted_total: score ? Number(score.weighted_total) : null,
    max_total: score ? Number(score.max_total) : null,
  };
}

const num = (v: unknown) => (v == null ? null : Number(v));

/** Turns Postgres error text into something a member of staff can read. */
function friendly(message: string | undefined) {
  if (!message) return "Something went wrong. Please try again.";
  if (/row-level security/i.test(message)) return "You do not have permission to do that.";
  return message.replace(/^.*?ERROR:\s*/i, "");
}

export function createSupabaseRepo(supabase: SupabaseClient): Repo {
  const uid = async () => (await supabase.auth.getUser()).data.user?.id ?? null;

  const repo: Repo = {
    mode: "supabase",

    async currentProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, role, employee_id, su_team")
        .eq("id", user.id)
        .single();
      return data ? ({ ...(data as Profile), email: user.email ?? null }) : null;
    },

    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return error ? "Email or password not recognised." : null;
    },

    async signUp(input) {
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: { data: { full_name: input.full_name, employee_id: input.employee_id, su_team: input.su_team } },
      });
      if (error)
        return {
          error: /registered|exists/i.test(error.message)
            ? "An account with this email already exists. Sign in instead."
            : /signups? not allowed|disabled/i.test(error.message)
              ? "New accounts are switched off for this prototype. Use a demo account."
              : "Sorry, the account could not be created. Please try again.",
        };
      return { needsConfirmation: !data.session };
    },

    async signOut() {
      await supabase.auth.signOut();
    },

    async updateProfile(input) {
      const id = await uid();
      if (!id) return "Sign in first.";
      const { error } = await supabase.from("profiles").update(input).eq("id", id);
      return error ? friendly(error.message) : null;
    },

    async settings(): Promise<Settings> {
      const [c, b, cat, st, app] = await Promise.all([
        supabase.from("criteria").select("*").order("sort_order"),
        supabase.from("priority_bands").select("*"),
        supabase.from("benefit_categories").select("*").order("sort_order"),
        supabase.from("stages").select("*"),
        supabase.from("app_settings").select("*").single(),
      ]);
      const stages = { ...DEFAULT_STAGES };
      for (const s of (st.data ?? []) as { key: Status; label: string; help: string }[])
        if ((STATUSES as readonly string[]).includes(s.key)) stages[s.key] = { label: s.label, help: s.help };
      return {
        criteria: ((c.data ?? []) as Criterion[]).map((x) => ({ ...x, weight: Number(x.weight) })),
        bands: ((b.data ?? []) as Band[]).map((x) => ({ ...x, min_score: Number(x.min_score) })),
        categories: (cat.data ?? []) as Category[],
        stages,
        waiting_threshold_days: Number(app.data?.waiting_threshold_days ?? 7),
        gbp_per_hour: Number(app.data?.gbp_per_hour ?? 20),
      };
    },

    async saveSettings(input) {
      // Each update is checked by RLS: only the project manager can change these.
      for (const c of input.criteria) {
        const { key, ...rest } = c;
        const { error } = await supabase.from("criteria").update(rest).eq("key", key);
        if (error) return friendly(error.message);
      }
      for (const b of input.bands) {
        const { error } = await supabase.from("priority_bands").update({ min_score: b.min_score }).eq("key", b.key);
        if (error) return friendly(error.message);
      }
      for (const s of input.stages) {
        const { error } = await supabase.from("stages").update({ label: s.label, help: s.help }).eq("key", s.key);
        if (error) return friendly(error.message);
      }
      for (const c of input.categories) {
        const { error } = await supabase.from("benefit_categories").update({ label: c.label, active: c.active }).eq("key", c.key);
        if (error) return friendly(error.message);
      }
      if (input.new_category) {
        const { error } = await supabase
          .from("benefit_categories")
          .insert({ ...input.new_category, sort_order: input.categories.length + 1 });
        if (error) return /duplicate/i.test(error.message) ? "That category key already exists." : friendly(error.message);
      }
      const { data, error } = await supabase
        .from("app_settings")
        .update({
          waiting_threshold_days: input.waiting_threshold_days,
          gbp_per_hour: input.gbp_per_hour,
          updated_at: new Date().toISOString(),
          updated_by: await uid(),
        })
        .eq("id", true)
        .select("id");
      if (error) return friendly(error.message);
      if (!data?.length) return "Only the Digital Project Manager can change settings.";
      return null;
    },

    async myRequests() {
      const id = await uid();
      const { data } = await supabase
        .from("requests")
        .select(REQUEST_SELECT)
        .eq("requester_id", id)
        .order("created_at", { ascending: false });
      return (data ?? []).map(toListItem);
    },

    async listRequests(statuses) {
      let q = supabase.from("requests").select(REQUEST_SELECT).order("created_at", { ascending: false });
      if (statuses) q = q.in("status", statuses);
      const { data } = await q;
      return (data ?? []).map(toListItem);
    },

    async overview() {
      const { data } = await supabase.rpc("pipeline_overview");
      return ((data ?? []) as Raw[]).map((r) => ({
        ...(r as OverviewRow),
        weighted_total: num(r.weighted_total),
        max_total: num(r.max_total),
      }));
    },

    async getRequest(id): Promise<RequestDetail | null> {
      const { data: row } = await supabase.from("requests").select(REQUEST_SELECT).eq("id", id).maybeSingle();
      if (!row) return null;
      const request = toListItem(row);
      const [history, decisions, messages, notes, score, benefits, original] = await Promise.all([
        supabase.from("status_history").select("*, changer:profiles!status_history_changed_by_fkey(full_name)").eq("request_id", id).order("changed_at"),
        supabase.from("decisions").select("*, decider:profiles!decisions_decided_by_fkey(full_name)").eq("request_id", id).order("decided_at"),
        supabase.from("request_messages").select("*, author:profiles!request_messages_author_id_fkey(full_name)").eq("request_id", id).order("created_at"),
        supabase.from("request_notes").select("*, author:profiles!request_notes_author_id_fkey(full_name)").eq("request_id", id).order("created_at"),
        supabase.from("triage_scores").select("*, scorer:profiles!triage_scores_scored_by_fkey(full_name)").eq("request_id", id).maybeSingle(),
        supabase.from("benefits").select("*").eq("request_id", id).order("recorded_at"),
        request.duplicate_of
          ? supabase.rpc("pipeline_overview").eq("id", request.duplicate_of).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      const profile = await repo.currentProfile();
      const canSeeNotes = profile?.role === "engineer" || profile?.role === "project_manager";
      const s = score.data as Raw | null;
      let orig = original.data as Raw | null;
      if (!orig && request.duplicate_of) {
        // Requesters cannot call pipeline_overview; fall back to what RLS lets them read.
        const { data } = await supabase.from("requests").select("id, reference, title").eq("id", request.duplicate_of).maybeSingle();
        orig = data;
      }
      return {
        request,
        history: ((history.data ?? []) as Raw[]).map(({ changer, ...h }) => ({ ...(h as RequestDetail["history"][number]), changed_by_name: (changer as Named)?.full_name ?? null })),
        decisions: ((decisions.data ?? []) as Raw[]).map(({ decider, ...d }) => ({ ...(d as RequestDetail["decisions"][number]), decided_by_name: (decider as Named)?.full_name ?? null })),
        messages: ((messages.data ?? []) as Raw[]).map(({ author, ...m }) => ({ ...(m as RequestDetail["messages"][number]), author_name: (author as Named)?.full_name ?? null })),
        notes: canSeeNotes
          ? ((notes.data ?? []) as Raw[]).map(({ author, ...n }) => ({ ...(n as NonNullable<RequestDetail["notes"]>[number]), author_name: (author as Named)?.full_name ?? null }))
          : null,
        score: s
          ? ({ ...(s as RequestDetail["score"] & object), weighted_total: Number(s.weighted_total), max_total: Number(s.max_total), scored_by_name: (s.scorer as Named)?.full_name ?? null })
          : null,
        benefits: ((benefits.data ?? []) as Raw[]).map((b) => ({ ...(b as Benefit), amount: num(b.amount) })),
        original: orig ? { id: Number(orig.id), reference: String(orig.reference), title: String(orig.title ?? "Original request") } : null,
      };
    },

    async similar(title) {
      const { data } = await supabase.rpc("similar_requests", { p_title: title });
      return (data ?? []) as SimilarRequest[];
    },

    async createRequest(input) {
      const { data, error } = await supabase
        .from("requests")
        .insert({ ...input, source: "front_door", requester_id: await uid() })
        .select("id, reference")
        .single();
      if (error || !data) return { error: "Sorry, your idea could not be saved. Please try again." };
      return { id: Number(data.id), reference: String(data.reference) };
    },

    async createHackathon(rows, hackathon_name) {
      const requester_id = await uid();
      const { data, error } = await supabase
        .from("requests")
        .insert(rows.map((r) => ({ ...r, source: "hackathon", hackathon_name, requester_id })))
        .select("id");
      if (error) return { error: friendly(error.message) };
      return { created: data?.length ?? 0 };
    },

    async reply(id, body) {
      const { error } = await supabase.rpc("reply_to_request", { p_request_id: id, p_body: body });
      return error ? friendly(error.message) : null;
    },

    async saveAssessment(id, input) {
      const { scores, rationale, simpler_answer_checked, simpler_answer_note, ...fields } = input;
      const { data: updated, error } = await supabase.from("requests").update(fields).eq("id", id).select("status");
      if (error) return friendly(error.message);
      if (!updated?.length) return "Only the Digital Project Manager can assess and score requests.";
      const { error: sErr } = await supabase.from("triage_scores").upsert({
        request_id: id,
        ...scores,
        rationale,
        simpler_answer_checked,
        simpler_answer_note,
        scored_by: await uid(),
        scored_at: new Date().toISOString(),
      });
      if (sErr) return friendly(sErr.message);
      if (updated[0].status === "submitted") {
        const { error: mErr } = await supabase.rpc("move_request", { p_request_id: id, p_to: "assessing", p_note: "Assessment started." });
        if (mErr) return friendly(mErr.message);
      }
      return null;
    },

    async recordDecision(id, input) {
      const { error } = await supabase.rpc("record_decision", {
        p_request_id: id,
        p_decision: input.decision,
        p_reason: input.reason || null,
        p_deferred_until: input.deferred_until || null,
        p_duplicate_of: input.duplicate_of || null,
        p_redirected_to: input.redirected_to || null,
      });
      return error ? friendly(error.message) : null;
    },

    async move(id, to, note) {
      const { error } = await supabase.rpc("move_request", { p_request_id: id, p_to: to, p_note: note });
      return error ? friendly(error.message) : null;
    },

    async saveDelivery(id, input) {
      const { data, error } = await supabase.from("requests").update(input).eq("id", id).select("id");
      if (error) return friendly(error.message);
      return data?.length ? null : "Request not found, or you cannot change it.";
    },

    async addNote(id, kind, body) {
      const { error } = await supabase.from("request_notes").insert({ request_id: id, kind, body, author_id: await uid() });
      return error ? "Only the AI Foundry team can add notes." : null;
    },

    async addBenefit(id, input) {
      const { error } = await supabase.from("benefits").insert({ request_id: id, ...input, recorded_by: await uid() });
      return error ? (/row-level/i.test(error.message) ? "Only the Digital Project Manager can record benefits." : friendly(error.message)) : null;
    },

    async deleteBenefit(benefitId) {
      const { data, error } = await supabase.from("benefits").delete().eq("id", benefitId).select("id");
      if (error) return friendly(error.message);
      return data?.length ? null : "Only the Digital Project Manager can remove benefits.";
    },

    async engineers() {
      const { data } = await supabase.from("profiles").select("id, full_name").eq("role", "engineer").order("full_name");
      return (data ?? []) as { id: string; full_name: string }[];
    },

    async benefitTotals() {
      const { data } = await supabase.rpc("benefit_totals");
      return ((data ?? []) as Raw[]).map((t) => ({ ...(t as BenefitTotal), total: num(t.total), entries: Number(t.entries) }));
    },

    async benefitTotalsByTeam() {
      const { data } = await supabase.rpc("benefit_totals_by_team");
      return ((data ?? []) as Raw[]).map((t) => ({ ...(t as BenefitTeamTotal), total: num(t.total), entries: Number(t.entries) }));
    },

    async benefitRows() {
      const { data } = await supabase
        .from("benefits")
        .select("*, request:requests(reference, title, business_area, status)")
        .order("recorded_at", { ascending: false });
      return ((data ?? []) as Raw[])
        .filter((b) => b.request)
        .map(({ request, ...b }) => ({
          ...(b as Benefit),
          amount: num(b.amount),
          reference: request.reference,
          title: request.title,
          su_team: request.business_area,
          request_status: request.status,
        })) as BenefitRow[];
    },

    async notifications() {
      const { data } = await supabase
        .from("notifications")
        .select("id, request_id, kind, message, created_at, read_at")
        .order("created_at", { ascending: false })
        .limit(100);
      return (data ?? []) as NotificationEntry[];
    },

    async unreadCount() {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null);
      return count ?? 0;
    },

    async markAllRead() {
      await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    },

    async sendReminders() {
      const { data, error } = await supabase.rpc("send_waiting_reminders");
      return error ? { error: friendly(error.message) } : { count: Number(data ?? 0) };
    },
  };
  return repo;
}
