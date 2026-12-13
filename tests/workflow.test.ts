// Unit tests for the business rules (REQUIREMENTS.md §3–§6).
// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STATUSES, type Status } from "@/lib/status";
import { DEFAULT_BANDS, DEFAULT_CRITERIA } from "@/lib/seed-data";
import type { Benefit } from "@/lib/types";
import {
  TRANSITIONS,
  benefitTotals,
  benefitTotalsByTeam,
  canTransition,
  decisionError,
  efficiencyHours,
  gateError,
  isStuck,
  priorityBand,
  referenceFor,
  similarity,
  sumTotals,
  validateIntake,
  weightedTotal,
  type IntakeValues,
} from "@/lib/workflow";

const sql = readFileSync("supabase/migrations/0003_workflow.sql", "utf8");

test("status list matches the database check constraint", () => {
  const block = sql.match(/requests_status_check check \(status in \(([\s\S]*?)\)\)/)![1];
  const dbStatuses = [...block.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
  assert.deepEqual([...dbStatuses].sort(), [...STATUSES].sort());
});

test("allowed moves match is_allowed_transition() in SQL exactly", () => {
  const fn = sql.match(/function public\.is_allowed_transition[\s\S]*?\$\$([\s\S]*?)\$\$/)![1];
  const dbPairs = new Set([...fn.matchAll(/\('([a-z_]+)', '([a-z_]+)'\)/g)].map((m) => `${m[1]}>${m[2]}`));
  const tsPairs = new Set(Object.entries(TRANSITIONS).flatMap(([f, tos]) => tos.map((t) => `${f}>${t}`)));
  assert.deepEqual([...tsPairs].sort(), [...dbPairs].sort());
});

test("workflow: closed outcomes are final and live only comes from testing", () => {
  for (const s of ["declined", "duplicate", "redirected", "advice_given", "closed"] as Status[]) assert.equal(TRANSITIONS[s].length, 0);
  assert.ok(canTransition("business_testing", "live"));
  assert.ok(!canTransition("submitted", "live"));
  assert.ok(canTransition("needs_details", "submitted"), "a reply returns the request to the queue");
});

test("weighted score: benefit potential and speed to value count double, max 35", () => {
  const all5 = { strategic_alignment: 5, benefit_potential: 5, complexity: 5, resource_requirements: 5, speed_to_value: 5 };
  assert.deepEqual(weightedTotal(all5, DEFAULT_CRITERIA), { total: 35, max: 35 });
  const mixed = { strategic_alignment: 3, benefit_potential: 4, complexity: 3, resource_requirements: 3, speed_to_value: 5 };
  assert.equal(weightedTotal(mixed, DEFAULT_CRITERIA).total, 3 + 8 + 3 + 3 + 10);
});

test("priority bands: High ≥ 28, Medium 18–27, Low ≤ 17", () => {
  assert.equal(priorityBand(28, DEFAULT_BANDS)?.key, "high");
  assert.equal(priorityBand(27, DEFAULT_BANDS)?.key, "medium");
  assert.equal(priorityBand(18, DEFAULT_BANDS)?.key, "medium");
  assert.equal(priorityBand(17, DEFAULT_BANDS)?.key, "low");
  assert.equal(priorityBand(7, DEFAULT_BANDS)?.key, "low");
});

const b = (id: number, request_id: number, benefit_type: "estimated" | "actual", unit: Benefit["unit"], amount: number | null, category = "efficiency"): Benefit => ({
  id, request_id, category, description: "x", benefit_type, unit, amount, baseline_method: null, recorded_at: "2026-12-01",
});

test("benefit totals never mix estimated and actual, skip duplicates and text", () => {
  const requests = [
    { id: 1, status: "live" as Status, business_area: "Volunteering" as const },
    { id: 2, status: "duplicate" as Status, business_area: "Volunteering" as const },
  ];
  const benefits = [
    b(1, 1, "estimated", "hours_per_year", 100),
    b(2, 1, "actual", "hours_per_year", 80),
    b(3, 2, "estimated", "hours_per_year", 999), // duplicate: must not count
    b(4, 1, "actual", "text", null, "service"), // text: never summed
    b(5, 1, "actual", "gbp_per_year", 500, "financial"),
  ];
  const totals = benefitTotals(benefits, requests);
  assert.equal(sumTotals(totals, "estimated", "hours_per_year"), 100);
  assert.equal(sumTotals(totals, "actual", "hours_per_year"), 80);
  assert.equal(sumTotals(totals, "actual", "gbp_per_year"), 500);
  const text = totals.find((t) => t.unit === "text")!;
  assert.equal(text.total, null);
  assert.equal(text.entries, 1);
  const team = benefitTotalsByTeam(benefits, requests);
  assert.equal(sumTotals(team, "estimated", "hours_per_year"), 100);
});

test("efficiency helper: (before − after) × times a year × people → hours", () => {
  assert.equal(efficiencyHours(60, 0, 230, 1), 230);
  assert.equal(efficiencyHours(30, 10, 46, 3), 46);
  assert.equal(efficiencyHours(10, 20, 46, 3), 0, "never negative");
});

test("gates: DPIA before in_progress, tested business owner before live", () => {
  const base = { personal_data: "no" as const, financial_data: "no" as const, dpia_completed: false, business_owner: null, business_owner_tested: false };
  assert.equal(gateError(base, "in_progress"), null);
  assert.match(gateError({ ...base, personal_data: "yes" }, "in_progress")!, /DPIA/);
  assert.match(gateError({ ...base, financial_data: "not_sure" }, "in_progress")!, /DPIA/, "not sure counts as yes");
  assert.equal(gateError({ ...base, personal_data: "yes", dpia_completed: true }, "in_progress"), null);
  assert.match(gateError(base, "live")!, /business owner/);
  assert.match(gateError({ ...base, business_owner: "Jo (test)" }, "live")!, /tested/);
  assert.equal(gateError({ ...base, business_owner: "Jo (test)", business_owner_tested: true }, "live"), null);
});

test("decisions: reason required except accept; accept needs score + simpler check", () => {
  const ctx = { requestId: 5, from: "assessing" as Status, scored: true, simplerChecked: true };
  assert.match(decisionError({ decision: "decline", reason: "" }, ctx)!, /reason/i);
  assert.equal(decisionError({ decision: "decline", reason: "Not a good fit now." }, ctx), null);
  assert.equal(decisionError({ decision: "accept", reason: "" }, ctx), null);
  assert.match(decisionError({ decision: "accept", reason: "" }, { ...ctx, simplerChecked: false })!, /simpler/);
  assert.match(decisionError({ decision: "duplicate", reason: "Same as AF-002.", duplicate_of: 5 }, ctx)!, /original/);
  assert.match(decisionError({ decision: "defer", reason: "Waiting on IT." }, ctx)!, /date/);
  assert.match(decisionError({ decision: "redirect", reason: "IT can fix it." }, ctx)!, /team/);
  assert.match(decisionError({ decision: "accept", reason: "" }, { ...ctx, from: "live" })!, /not available/);
});

const intake = (over: Partial<IntakeValues> = {}): IntakeValues => ({
  title: "Volunteer hours form", description: "Volunteers email hours and we copy them by hand.", business_area: "Volunteering",
  frequency: "weekly", people_count: "2", time_amount: "1.5", time_unit: "hours", tools_used: "", personal_data: "yes",
  financial_data: "no", business_owner: "", urgency: "", attachment_name: "", sensitive: "", ...over,
});

test("intake validation: valid form is cleaned, hours become minutes", () => {
  const { errors, clean } = validateIntake(intake());
  assert.deepEqual(errors, {});
  assert.equal(clean!.minutes_each, 90);
  assert.equal(clean!.tools_used, null);
});

test("intake validation: each required field has a clear error", () => {
  const { errors, clean } = validateIntake(intake({ title: "abc", description: "short", business_area: "Nope", frequency: "", people_count: "0", time_amount: "", personal_data: "", financial_data: "" }));
  assert.equal(clean, null);
  for (const k of ["title", "description", "business_area", "frequency", "people_count", "time_amount", "personal_data", "financial_data"])
    assert.ok(errors[k as keyof IntakeValues], `${k} should have an error`);
});

test("stuck flag only for active stages past the threshold", () => {
  const now = new Date("2026-12-13T12:00:00Z");
  assert.ok(isStuck({ status: "needs_details", status_changed_at: "2026-12-01T12:00:00Z" }, 7, now));
  assert.ok(!isStuck({ status: "needs_details", status_changed_at: "2026-12-10T12:00:00Z" }, 7, now));
  assert.ok(!isStuck({ status: "closed", status_changed_at: "2026-01-01T12:00:00Z" }, 7, now));
});

test("reference format AF-### and duplicate-hint similarity", () => {
  assert.equal(referenceFor(7), "AF-007");
  assert.equal(referenceFor(1234), "AF-1234");
  assert.equal(similarity("Advice appointment texts", "Advice Service appointment reminders"), 2);
  assert.equal(similarity("Automate the request", "Shop stock"), 0, "stop words do not match");
});
