// Access rules in demo mode mirror the RLS policies in 0003_workflow.sql.
// (The SQL policies themselves are checked by supabase/tests/rls_checks.sql.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createDemoRepo, resetDemoDb } from "@/lib/data/demo";

function as(email: string) {
  const jar = new Map<string, string>();
  const cookies = {
    get: (n: string) => (jar.has(n) ? { value: jar.get(n)! } : undefined),
    set: (n: string, v: string) => void jar.set(n, v),
    delete: (n: string) => void jar.delete(n),
  };
  const repo = createDemoRepo(cookies);
  return { repo, login: () => repo.signIn(email, process.env.DEMO_PASSWORD ?? "Foundry-Demo-2026!") };
}

test("requester sees only their own requests and cannot open others", async () => {
  resetDemoDb();
  const { repo, login } = as("requester2@aifoundry.test");
  assert.equal(await login(), null);
  const mine = await repo.listRequests();
  const me = (await repo.currentProfile())!;
  assert.ok(mine.length > 0);
  assert.ok(mine.every((r) => r.requester_id === me.id));
  assert.equal(await repo.getRequest(2), null, "AF-002 belongs to requester 1");
  assert.deepEqual(await repo.overview(), [], "no pipeline overview for requesters");
  assert.deepEqual(await repo.benefitTotals(), [], "no totals for requesters");
});

test("requester never receives scores or internal notes", async () => {
  resetDemoDb();
  const { repo, login } = as("requester@aifoundry.test");
  await login();
  const d = (await repo.getRequest(2))!;
  assert.equal(d.score, null);
  assert.equal(d.notes, null);
  assert.ok(d.decisions.length > 0, "but decisions and reasons are visible");
});

test("sensitive request: panel and unassigned engineer cannot open it; PM and assigned engineer can", async () => {
  resetDemoDb();
  const SENSITIVE = 6; // "Draft replies for advisers to check"
  for (const [email, allowed] of [
    ["panel@aifoundry.test", false],
    ["engineer2@aifoundry.test", false],
    ["engineer@aifoundry.test", true],
    ["pm@aifoundry.test", true],
    ["requester@aifoundry.test", true],
    ["requester2@aifoundry.test", false],
  ] as const) {
    const { repo, login } = as(email);
    await login();
    assert.equal(!!(await repo.getRequest(SENSITIVE)), allowed, email);
  }
  const { repo, login } = as("panel@aifoundry.test");
  await login();
  const row = (await repo.overview()).find((r) => r.id === SENSITIVE)!;
  assert.equal(row.title, "Confidential request", "counted but masked for the panel");
  assert.equal(row.restricted, true);
});

test("only the PM records decisions and settings; engineers move only allocated work", async () => {
  resetDemoDb();
  const eng = as("engineer@aifoundry.test");
  await eng.login();
  assert.match((await eng.repo.recordDecision(10, { decision: "decline", reason: "Not for now, sorry." }))!, /Project Manager/);
  const settings = await eng.repo.settings();
  assert.match((await eng.repo.saveSettings({ ...settings, stages: [], bands: [], new_category: null }))!, /Project Manager/);
  // AF-005 is allocated to engineer2, not engineer.
  assert.match((await eng.repo.move(5, "business_testing", null))!, /cannot change/);
  // requester cannot move anything
  const req = as("requester@aifoundry.test");
  await req.login();
  assert.match((await req.repo.move(7, "in_progress", null))!, /cannot change|not found/i);
});

test("reply keeps the same reference and returns the request to the queue", async () => {
  resetDemoDb();
  const { repo, login } = as("requester@aifoundry.test");
  await login();
  const before = (await repo.getRequest(9))!.request;
  assert.equal(before.status, "needs_details");
  assert.equal(await repo.reply(9, "The events list is on the website CMS."), null);
  const after = (await repo.getRequest(9))!.request;
  assert.equal(after.status, "submitted");
  assert.equal(after.reference, before.reference);
});
