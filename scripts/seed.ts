/**
 * Creates demo accounts and fictional test data in your Supabase project.
 * Uses the same data as demo mode (src/lib/seed-data.ts).
 *
 *   npm run seed            add demo users + data (skips data if some exists)
 *   npm run seed -- --reset delete ALL requests first, then re-seed
 *
 * For references that start again at AF-001, first run this in the Supabase
 * SQL editor:  truncate public.requests restart identity cascade;
 *
 * Needs SUPABASE_SERVICE_ROLE_KEY in .env.local. That key bypasses all
 * security rules: keep it out of Git and never use it in browser code.
 * Run migrations 0001, 0002 and 0003 first. All data here is invented.
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import {
  DEMO_USERS,
  SEED_REQUESTS,
  daysAgoIso,
  daysFromTodayDate,
  fillRefs,
  type UserKey,
} from "../src/lib/seed-data";
import { DEFAULT_STAGES } from "../src/lib/status";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.DEMO_PASSWORD ?? "Foundry-Demo-2026!";

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CRITERIA = ["strategic_alignment", "benefit_potential", "complexity", "resource_requirements", "speed_to_value"];

function must<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

async function ensureUser(email: string, name: string): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (data?.user) return data.user.id;
  if (error && !/already/i.test(error.message)) throw error;
  for (let page = 1; page < 20; page++) {
    const { data: list, error: listErr } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (listErr) throw listErr;
    const found = list.users.find((u) => u.email === email);
    if (found) {
      // Keep the password in step with DEMO_PASSWORD.
      await admin.auth.admin.updateUserById(found.id, { password });
      return found.id;
    }
    if (list.users.length < 200) break;
  }
  throw new Error(`Could not create or find ${email}`);
}

async function main() {
  const reset = process.argv.includes("--reset");
  const uid = {} as Record<UserKey, string>;

  for (const u of DEMO_USERS) {
    uid[u.key] = await ensureUser(u.email, u.name);
    must(
      await admin
        .from("profiles")
        .update({ full_name: u.name, role: u.role, employee_id: u.employee_id, su_team: u.su_team })
        .eq("id", uid[u.key]),
      `profile ${u.email}`,
    );
    console.log(`user  ${u.email.padEnd(28)} ${u.role}`);
  }

  if (reset) {
    must(await admin.from("requests").delete().gt("id", 0), "reset");
    console.log("reset: deleted existing requests");
  } else {
    const { count } = await admin.from("requests").select("id", { count: "exact", head: true });
    if ((count ?? 0) > 0) {
      console.log(`requests already exist (${count}); run with --reset to replace them`);
      return;
    }
  }

  const ids: number[] = [];
  const refs: string[] = [];

  for (const [index, s] of SEED_REQUESTS.entries()) {
    const last = s.steps.at(-1);
    const finalStatus = last ? last.to : "submitted";
    const created = daysAgoIso(s.createdDaysAgo);
    const changed = last ? daysAgoIso(last.daysAgo) : created;

    // Inserted directly with its final status: the service role bypasses RLS
    // and the workflow trigger only checks updates.
    const inserted = must(
      await admin
        .from("requests")
        .insert({
          title: s.title,
          description: s.description,
          business_area: s.area,
          source: s.source,
          hackathon_name: s.hackathon_name ?? null,
          frequency: s.frequency,
          people_count: s.people,
          minutes_each: s.minutes,
          tools_used: s.tools ?? null,
          personal_data: s.personal,
          financial_data: s.financial,
          urgency: s.urgency ?? null,
          sensitive: !!s.sensitive,
          category: s.category ?? null,
          business_owner: s.owner ?? null,
          business_owner_tested: !!s.ownerTested,
          dpia_completed: !!s.dpia,
          engineer_id: s.engineer ? uid[s.engineer] : null,
          duplicate_of: s.duplicateOf != null ? ids[s.duplicateOf] : null,
          redirected_to: s.redirectedTo ?? null,
          deferred_until: s.deferredForDays != null ? daysFromTodayDate(s.deferredForDays) : null,
          requester_id: uid[s.who],
          status: finalStatus,
          created_at: created,
          updated_at: changed,
          status_changed_at: changed,
        })
        .select("id, reference")
        .single(),
      `request ${s.title}`,
    );
    if (!inserted) throw new Error(`request ${s.title}: no row returned`);
    const req: { id: number; reference: string } = inserted;
    ids[index] = req.id;
    refs[index] = req.reference;

    // The insert trigger logged "Request submitted" with the final status; fix it.
    must(
      await admin.from("status_history").update({ to_status: "submitted", changed_at: created }).eq("request_id", req.id),
      "history fix",
    );
    must(await admin.from("notifications").update({ created_at: created, read_at: created }).eq("request_id", req.id), "notification fix");

    let from = "submitted";
    for (const raw of s.steps) {
      const note = fillRefs(raw.note, (n) => refs[n]) ?? null;
      const at = daysAgoIso(raw.daysAgo);
      if (raw.decision) {
        must(
          await admin.from("decisions").insert({ request_id: req.id, decision: raw.decision, reason: note, decided_by: uid[raw.by], decided_at: at }),
          "decision",
        );
        if (raw.decision === "needs_details" && note)
          must(await admin.from("request_messages").insert({ request_id: req.id, kind: "question", body: note, author_id: uid[raw.by], created_at: at }), "message");
      }
      must(
        await admin.from("status_history").insert({ request_id: req.id, from_status: from, to_status: raw.to, note, changed_by: uid[raw.by], changed_at: at }),
        "history",
      );
      const kind =
        raw.to === "needs_details" ? "needs_details"
        : ["backlog", "declined", "deferred", "duplicate", "redirected", "advice_given"].includes(raw.to) ? "decision"
        : raw.to === "live" ? "delivered"
        : "update";
      must(
        await admin.from("notifications").insert({
          user_id: uid[s.who], request_id: req.id, kind,
          message: `${req.reference} “${s.title}” is now: ${DEFAULT_STAGES[raw.to].label}${note ? `. ${note}` : ""}`.slice(0, 600),
          created_at: at, read_at: raw.daysAgo > 5 ? at : null,
        }),
        "notification",
      );
      from = raw.to;
    }

    if (s.scores) {
      must(
        await admin.from("triage_scores").insert({
          request_id: req.id,
          ...Object.fromEntries(CRITERIA.map((k, i) => [k, s.scores![i]])),
          rationale: s.rationale ?? null,
          simpler_answer_checked: !!s.simpler,
          simpler_answer_note: s.simpler ?? null,
          scored_by: uid.pm,
          scored_at: daysAgoIso(Math.max(s.createdDaysAgo - 3, 0)),
        }),
        "score",
      );
    }
    for (const n of s.notes ?? [])
      must(await admin.from("request_notes").insert({ request_id: req.id, kind: n.kind, body: n.body, author_id: uid[n.by], created_at: daysAgoIso(n.daysAgo) }), "note");
    for (const b of s.benefits ?? [])
      must(
        await admin.from("benefits").insert({
          request_id: req.id, category: b.category, description: b.description, benefit_type: b.type,
          unit: b.unit, amount: b.amount, baseline_method: b.baseline ?? null,
          recorded_at: daysAgoIso(b.daysAgo).slice(0, 10), recorded_by: uid.pm,
        }),
        "benefit",
      );
    console.log(`req   ${req.reference}  ${s.title}  →  ${finalStatus}`);
  }

  console.log(`\nDone. Sign in with any demo email and the password in DEMO_PASSWORD.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
