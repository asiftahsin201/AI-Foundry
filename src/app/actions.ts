"use server";

// All Server Actions. Each one validates the form on the server, then calls
// the repository, which acts as the signed-in user (RLS applies). Errors come
// back to the page as ?error=… (or, for the intake form, as inline errors).
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getRepo } from "@/lib/data";
import { homeFor } from "@/lib/auth";
import { DEMO_USERS } from "@/lib/seed-data";
import { isStatus } from "@/lib/status";
import {
  CRITERIA_KEYS,
  DECISIONS,
  SU_TEAMS,
  UNIT_LABELS,
  isSuTeam,
  type BenefitType,
  type BenefitUnit,
  type DecisionKind,
} from "@/lib/types";
import { validScores, validateIntake, type IntakeErrors, type IntakeValues } from "@/lib/workflow";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const withMsg = (path: string, key: "error" | "ok", msg: string) =>
  `${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(msg)}`;
const back = (path: string, msg: string): never => redirect(withMsg(path, "error", msg));
const done = (path: string, msg: string): never => redirect(withMsg(path, "ok", msg));
const requestPath = (id: number) => `/requests/${id}`;
const idFrom = (fd: FormData) => {
  const id = Number(fd.get("request_id"));
  if (!Number.isInteger(id) || id < 1) back("/", "That request could not be found.");
  return id;
};
const refresh = (...paths: string[]) => paths.forEach((p) => revalidatePath(p));

// ---------- Auth ----------
export async function signIn(formData: FormData) {
  const email = str(formData, "email");
  const password = String(formData.get("password") ?? "");
  if (!email || !password) back("/login", "Enter your work email and password.");
  const repo = await getRepo();
  const error = await repo.signIn(email, password);
  if (error) back("/login", error);
  const profile = await repo.currentProfile();
  redirect(profile ? homeFor(profile.role) : "/");
}

// One-click demo sign-in (only when NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS=true).
export async function demoSignIn(formData: FormData) {
  if (process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS !== "true") back("/login", "Demo accounts are switched off.");
  const email = str(formData, "email");
  if (!DEMO_USERS.some((u) => u.email === email)) back("/login", "Unknown demo account.");
  const repo = await getRepo();
  const error = await repo.signIn(email, process.env.DEMO_PASSWORD ?? "Foundry-Demo-2026!");
  if (error) back("/login", "The demo account could not sign in. Has `npm run seed` been run with the same DEMO_PASSWORD?");
  const profile = await repo.currentProfile();
  redirect(profile ? homeFor(profile.role) : "/");
}

// "Create a staff account": always a requester. Roles are given by an admin.
export async function signUp(formData: FormData) {
  const full_name = str(formData, "full_name");
  const email = str(formData, "email").toLowerCase();
  const employee_id = str(formData, "employee_id").toUpperCase();
  const su_team = str(formData, "su_team");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");

  if (full_name.length < 2 || full_name.length > 80) back("/signup", "Enter your name (2 to 80 characters).");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) back("/signup", "Enter a valid email address, for example jo@aifoundry.test.");
  if (!/^[A-Z0-9-]{3,20}$/.test(employee_id)) back("/signup", "Enter your employee ID, for example EMP-1234.");
  if (!isSuTeam(su_team)) back("/signup", "Choose your Students’ Union team.");
  if (password.length < 8) back("/signup", "Choose a password of at least 8 characters.");
  if (password !== confirm) back("/signup", "The two passwords do not match.");

  const repo = await getRepo();
  const result = await repo.signUp({ full_name, email, password, employee_id, su_team: su_team as (typeof SU_TEAMS)[number] });
  if (result.error) back("/signup", result.error);
  if (result.needsConfirmation) done("/login", "Account created. Check your email to confirm it, then sign in.");
  redirect("/dashboard");
}

export async function signOut() {
  await (await getRepo()).signOut();
  redirect("/login");
}

export async function updateProfile(formData: FormData) {
  const full_name = str(formData, "full_name");
  const employee_id = str(formData, "employee_id").toUpperCase() || null;
  const su_team = str(formData, "su_team") || null;
  if (full_name.length < 2 || full_name.length > 80) back("/profile", "Enter your name (2 to 80 characters).");
  if (employee_id && !/^[A-Z0-9-]{3,20}$/.test(employee_id)) back("/profile", "Employee IDs use letters, numbers and dashes, for example EMP-1234.");
  if (su_team && !isSuTeam(su_team)) back("/profile", "Choose a Students’ Union team.");
  const error = await (await getRepo()).updateProfile({ full_name, employee_id, su_team: su_team as never });
  if (error) back("/profile", error);
  refresh("/", "/profile");
  done("/profile", "Your details have been saved.");
}

// ---------- Intake: the Digital Front Door (§4) ----------
export type IntakeState = { errors: IntakeErrors; values: IntakeValues; message?: string };

const INTAKE_FIELDS: (keyof IntakeValues)[] = [
  "title", "description", "business_area", "frequency", "people_count", "time_amount", "time_unit",
  "tools_used", "personal_data", "financial_data", "business_owner", "urgency", "attachment_name", "sensitive",
];

export async function submitIntake(_prev: IntakeState, formData: FormData): Promise<IntakeState> {
  const values = Object.fromEntries(INTAKE_FIELDS.map((k) => [k, str(formData, k)])) as IntakeValues;
  // Mock attachment: only the file name is kept, linked to the reference.
  const file = formData.get("attachment");
  if (file && typeof file === "object" && "name" in file && file.name) values.attachment_name = String(file.name);

  const { errors, clean } = validateIntake(values);
  if (!clean) return { errors, values, message: "Please check the highlighted answers." };

  const repo = await getRepo();
  const result = await repo.createRequest(clean);
  if ("error" in result) return { errors: {}, values, message: result.error };

  refresh("/dashboard", "/my-requests", "/foundry/queue");
  redirect(`/requests/${result.id}/received`);
}

// ---------- Requester reply loop (rule 1, rule 3) ----------
export async function replyToRequest(formData: FormData) {
  const id = idFrom(formData);
  const body = str(formData, "body");
  if (body.length < 2) back(requestPath(id), "Write your reply first.");
  if (body.length > 2000) back(requestPath(id), "Keep your reply under 2,000 characters.");
  const error = await (await getRepo()).reply(id, body);
  if (error) back(requestPath(id), error);
  refresh(requestPath(id), "/dashboard", "/my-requests", "/foundry/queue");
  done(requestPath(id), "Thank you. Your reply has been sent and your request is back with the AI Foundry.");
}

// ---------- Assessment and scoring (§5) ----------
export async function saveAssessment(formData: FormData) {
  const id = idFrom(formData);
  const path = requestPath(id);
  const scores = validScores(Object.fromEntries(CRITERIA_KEYS.map((k) => [k, formData.get(k)])));
  if (!scores) back(path, "Score every criterion from 1 to 5.");
  const rationale = str(formData, "rationale");
  if (rationale.length > 2000) back(path, "Keep the rationale under 2,000 characters.");
  const simplerNote = str(formData, "simpler_answer_note");
  const engineer = str(formData, "engineer_id");
  const error = await (await getRepo()).saveAssessment(id, {
    category: str(formData, "category") || null,
    business_owner: str(formData, "business_owner").slice(0, 120) || null,
    sensitive: formData.get("sensitive") === "on",
    engineer_id: engineer || null,
    scores: scores!,
    rationale: rationale || null,
    simpler_answer_checked: formData.get("simpler_answer_checked") === "on",
    simpler_answer_note: simplerNote.slice(0, 1000) || null,
  });
  if (error) back(path, error);
  refresh(path, "/foundry/queue", "/foundry/pipeline", "/foundry");
  done(path, "Assessment saved.");
}

// ---------- Decisions (rule 2) ----------
export async function recordDecision(formData: FormData) {
  const id = idFrom(formData);
  const path = requestPath(id);
  const decision = str(formData, "decision") as DecisionKind;
  if (!(decision in DECISIONS)) back(path, "Choose a decision.");
  const duplicateOf = Number(str(formData, "duplicate_of").replace(/^AF-0*/i, ""));
  const error = await (await getRepo()).recordDecision(id, {
    decision,
    reason: str(formData, "reason"),
    deferred_until: str(formData, "deferred_until") || null,
    duplicate_of: Number.isInteger(duplicateOf) && duplicateOf > 0 ? duplicateOf : null,
    redirected_to: str(formData, "redirected_to") || null,
  });
  if (error) back(path, error);
  refresh(path, "/foundry/queue", "/foundry/pipeline", "/foundry", "/my-requests", "/dashboard");
  done(path, `Decision recorded: ${DECISIONS[decision].label}. The requester has been told.`);
}

// ---------- Pipeline and delivery (rules 4–6) ----------
export async function moveRequest(formData: FormData) {
  const id = idFrom(formData);
  const path = requestPath(id);
  const to = str(formData, "to_status");
  if (!isStatus(to)) back(path, "Choose a stage.");
  const note = str(formData, "note");
  if (note.length > 2000) back(path, "Keep the note under 2,000 characters.");
  const error = await (await getRepo()).move(id, to as never, note || null);
  if (error) back(path, error);
  refresh(path, "/foundry/pipeline", "/foundry", "/foundry/my-work", "/my-requests", "/dashboard");
  done(path, "Stage updated. The requester can see the change.");
}

export async function saveDelivery(formData: FormData) {
  const id = idFrom(formData);
  const path = requestPath(id);
  const owner = str(formData, "business_owner");
  if (owner.length > 120) back(path, "Keep the business owner under 120 characters.");
  const input: Parameters<Awaited<ReturnType<typeof getRepo>>["saveDelivery"]>[1] = {
    business_owner: owner || null,
    business_owner_tested: formData.get("business_owner_tested") === "on",
    dpia_completed: formData.get("dpia_completed") === "on",
  };
  if (formData.has("engineer_id")) input.engineer_id = str(formData, "engineer_id") || null;
  const error = await (await getRepo()).saveDelivery(id, input);
  if (error) back(path, error);
  refresh(path, "/foundry/pipeline", "/foundry/my-work");
  done(path, "Delivery details saved.");
}

export async function addNote(formData: FormData) {
  const id = idFrom(formData);
  const path = requestPath(id);
  const kind = str(formData, "kind") === "progress" ? "progress" : "feasibility";
  const body = str(formData, "body");
  if (body.length < 2 || body.length > 2000) back(path, "Write a note of up to 2,000 characters.");
  const error = await (await getRepo()).addNote(id, kind, body);
  if (error) back(path, error);
  refresh(path);
  done(path, kind === "progress" ? "Progress note added." : "Feasibility note added.");
}

// ---------- Benefits (§6) ----------
export async function addBenefit(formData: FormData) {
  const id = idFrom(formData);
  const path = requestPath(id);
  const category = str(formData, "category");
  const description = str(formData, "description");
  const benefit_type = str(formData, "benefit_type") as BenefitType;
  const unit = str(formData, "unit") as BenefitUnit;
  const rawAmount = str(formData, "amount");
  const recorded_at = str(formData, "recorded_at") || new Date().toISOString().slice(0, 10);

  if (!category) back(path, "Choose a benefit category.");
  if (description.length < 3 || description.length > 300) back(path, "Describe the benefit in 3 to 300 characters.");
  if (benefit_type !== "estimated" && benefit_type !== "actual") back(path, "Choose estimated or actual.");
  if (!(unit in UNIT_LABELS)) back(path, "Choose a unit.");
  let amount: number | null = null;
  if (unit !== "text") {
    amount = Number(rawAmount);
    if (!rawAmount || !Number.isFinite(amount) || amount < 0) back(path, "Enter an amount of 0 or more (or choose “described in words”).");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(recorded_at)) back(path, "Enter the date the benefit was recorded.");

  const error = await (await getRepo()).addBenefit(id, {
    category, description, benefit_type, unit, amount,
    baseline_method: str(formData, "baseline_method").slice(0, 500) || null,
    recorded_at,
  });
  if (error) back(path, error);
  refresh(path, "/foundry/benefits", "/foundry/governance", "/foundry");
  done(path, `${benefit_type === "actual" ? "Actual" : "Estimated"} benefit recorded.`);
}

export async function deleteBenefit(formData: FormData) {
  const id = idFrom(formData);
  const benefitId = Number(formData.get("benefit_id"));
  const error = await (await getRepo()).deleteBenefit(benefitId);
  if (error) back(requestPath(id), error);
  refresh(requestPath(id), "/foundry/benefits", "/foundry/governance");
  done(requestPath(id), "Benefit removed.");
}

// ---------- Notifications (rule 8) ----------
export async function markAllRead() {
  await (await getRepo()).markAllRead();
  refresh("/notifications", "/", "/dashboard");
  redirect("/notifications");
}

export async function sendReminders() {
  const result = await (await getRepo()).sendReminders();
  if ("error" in result) back("/foundry/queue", result.error);
  const { count } = result as { count: number };
  refresh("/foundry/queue");
  done("/foundry/queue", count === 0 ? "No reminders needed: nobody has waited past the threshold since the last reminder." : `${count} reminder${count === 1 ? "" : "s"} sent.`);
}

// ---------- Hackathon mode (§4) ----------
export async function createHackathon(formData: FormData) {
  const path = "/foundry/hackathon";
  const hackathon = str(formData, "hackathon_name");
  if (hackathon.length < 3 || hackathon.length > 120) back(path, "Name the hackathon (3 to 120 characters).");
  const rows: { title: string; description: string; business_area: (typeof SU_TEAMS)[number] }[] = [];
  for (let i = 0; i < 8; i++) {
    const title = str(formData, `title_${i}`);
    const description = str(formData, `description_${i}`);
    const area = str(formData, `business_area_${i}`);
    if (!title && !description) continue;
    const row = `Row ${i + 1}`;
    if (title.length < 5 || title.length > 120) back(path, `${row}: give a title of 5 to 120 characters.`);
    if (description.length < 20 || description.length > 2000) back(path, `${row}: describe the problem in 20 to 2,000 characters.`);
    if (!isSuTeam(area)) back(path, `${row}: choose the Students’ Union team.`);
    rows.push({ title, description, business_area: area as (typeof SU_TEAMS)[number] });
  }
  if (!rows.length) back(path, "Fill in at least one opportunity.");
  const result = await (await getRepo()).createHackathon(rows, hackathon);
  if ("error" in result) back(path, result.error);
  refresh("/foundry/queue", "/foundry/pipeline", "/foundry");
  done("/foundry/queue", `${rows.length} hackathon opportunit${rows.length === 1 ? "y" : "ies"} added to the review queue.`);
}

// ---------- Settings (rule 7) ----------
export async function saveSettings(formData: FormData) {
  const path = "/foundry/settings";
  const repo = await getRepo();
  const current = await repo.settings();
  const int = (k: string) => Number(str(formData, k));

  const criteria = current.criteria.map((c) => {
    const weight = int(`weight_${c.key}`);
    const label = str(formData, `label_${c.key}`) || c.label;
    const guidance = str(formData, `guidance_${c.key}`) || c.guidance;
    if (!Number.isInteger(weight) || weight < 0 || weight > 5) back(path, `${c.label}: use a weight from 0 to 5.`);
    if (label.length > 60 || guidance.length > 300) back(path, `${c.label}: label up to 60 and guidance up to 300 characters.`);
    return { key: c.key, label, guidance, weight };
  });
  const maxTotal = criteria.reduce((a, c) => a + c.weight * 5, 0);
  const high = int("band_high");
  const medium = int("band_medium");
  if (!Number.isFinite(high) || !Number.isFinite(medium) || medium < 1 || high <= medium || high > maxTotal)
    back(path, `Bands: High must be above Medium, and no more than the maximum score (${maxTotal}).`);

  const stages = Object.entries(current.stages).map(([key, s]) => {
    const label = str(formData, `stage_label_${key}`) || s.label;
    const help = str(formData, `stage_help_${key}`) || s.help;
    if (label.length > 40 || help.length > 300) back(path, `Stage “${s.label}”: label up to 40 and help up to 300 characters.`);
    return { key: key as never, label, help };
  });
  const categories = current.categories.map((c) => ({
    key: c.key,
    label: str(formData, `category_label_${c.key}`) || c.label,
    active: formData.get(`category_active_${c.key}`) === "on",
  }));
  const newKey = str(formData, "new_category_key").toLowerCase();
  const newLabel = str(formData, "new_category_label");
  if ((newKey || newLabel) && (!/^[a-z_]{2,30}$/.test(newKey) || newLabel.length < 2 || newLabel.length > 40))
    back(path, "New category: key in lower-case letters (2–30, underscores allowed) and a label of 2–40 characters.");

  const waiting = int("waiting_threshold_days");
  const rate = Number(str(formData, "gbp_per_hour"));
  if (!Number.isInteger(waiting) || waiting < 1 || waiting > 90) back(path, "Waiting threshold: a whole number of days from 1 to 90.");
  if (!Number.isFinite(rate) || rate <= 0 || rate > 500) back(path, "£ per hour: a number above 0.");

  const error = await repo.saveSettings({
    criteria,
    bands: [
      { key: "high", min_score: high },
      { key: "medium", min_score: medium },
      { key: "low", min_score: 0 },
    ],
    stages,
    categories,
    new_category: newKey ? { key: newKey, label: newLabel } : null,
    waiting_threshold_days: waiting,
    gbp_per_hour: Math.round(rate * 100) / 100,
  });
  if (error) back(path, error);
  revalidatePath("/", "layout");
  done(path, "Settings saved. New scores use the new weights; existing scores keep the weights they were given.");
}
