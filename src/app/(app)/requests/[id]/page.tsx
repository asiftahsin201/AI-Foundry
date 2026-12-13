import Link from "next/link";
import { notFound } from "next/navigation";
import { addNote, deleteBenefit, moveRequest, replyToRequest, saveDelivery } from "@/app/actions";
import Badge from "@/components/Badge";
import EmptyState from "@/components/EmptyState";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import StatusBadge from "@/components/StatusBadge";
import Timeline from "@/components/Timeline";
import { canViewAll, getSettings, requireRole } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { fmtDate, fmtDateTime, fmtDays, fmtMinutes, frequencyLabel, fmtNumber } from "@/lib/format";
import { DELIVERY_STATUSES, type Status } from "@/lib/status";
import { DECISIONS, SOURCE_LABELS, SU_TEAMS, UNIT_LABELS, YES_NO_UNSURE, type RequestDetail } from "@/lib/types";
import {
  currentHoursPerYear,
  daysSince,
  decisionsAllowed,
  gateError,
  isStuck,
  needsDpia,
  nextMoves,
  priorityBand,
} from "@/lib/workflow";
import AssessmentForm from "./AssessmentForm";
import BenefitForm from "./BenefitForm";
import DecisionForm from "./DecisionForm";

const REDIRECT_TEAMS = [
  "LSBU IT Services",
  "LSBU Estates and Facilities",
  "LSBU Student Services",
  "LSBU Timetabling",
  ...SU_TEAMS.filter((t) => t !== "Other").map((t) => `SU ${t}`),
];

export default async function RequestDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const profile = await requireRole();
  const id = Number((await params).id);
  const { error, ok } = await searchParams;
  if (!Number.isInteger(id) || id < 1) notFound();

  const repo = await getRepo();
  // RLS: a requester only gets their own requests back; sensitive requests
  // only reach the requester, the PM and the allocated engineer.
  const detail = await repo.getRequest(id);
  if (!detail) notFound();
  const settings = await getSettings();
  const r = detail.request;

  const isOwner = r.requester_id === profile.id;
  const pm = profile.role === "project_manager";
  const foundry = canViewAll(profile);
  const canDeliver = pm || (profile.role === "engineer" && r.engineer_id === profile.id);
  const [engineers, overview] = pm ? await Promise.all([repo.engineers(), repo.overview()]) : [[], []];
  const originals = overview.filter((o) => o.id !== r.id && o.status !== "duplicate" && !o.restricted);

  const stageLabel = (s: Status) => settings.stages[s].label;
  const categoryLabel = (k: string | null) => settings.categories.find((c) => c.key === k)?.label ?? "Not set yet";
  const days = daysSince(r.status_changed_at);
  const stuck = isStuck(r, settings.waiting_threshold_days);
  const band = r.weighted_total != null ? priorityBand(r.weighted_total, settings.bands) : null;
  const allowedDecisions = pm ? decisionsAllowed(r.status) : [];
  const moves = nextMoves(r.status).filter((to) => (to === "assessing" ? pm : canDeliver));
  const question = [...detail.messages].reverse().find((m) => m.kind === "question");
  const backHref = isOwner && !foundry ? "/my-requests" : profile.role === "panel" ? "/foundry/governance" : "/foundry/pipeline";

  return (
    <div className="space-y-6">
      <Notice error={error} ok={ok} />

      <div>
        <Link href={backHref} className="link inline-flex items-center gap-1 text-sm">
          <Icon name="back" className="h-4 w-4" /> Back
        </Link>
        <h1 className="page-title mt-3">{r.title}</h1>
        <p className="mt-1 text-muted">
          {r.reference} / {r.business_area} / {r.requester_name ?? "Requester"}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <StatusBadge status={r.status} />
          {r.sensitive && <Badge tone="purple">Confidential</Badge>}
          {r.personal_data !== "no" && <Badge tone="pink">Personal data: {YES_NO_UNSURE[r.personal_data]}</Badge>}
          {r.financial_data !== "no" && <Badge tone="yellow">Financial data: {YES_NO_UNSURE[r.financial_data]}</Badge>}
          {r.source === "hackathon" && <Badge tone="blue">Hackathon{r.hackathon_name ? `: ${r.hackathon_name}` : ""}</Badge>}
          {foundry && band && <Badge tone={band.key === "high" ? "green" : band.key === "medium" ? "yellow" : "grey"}>Priority: {band.label}</Badge>}
          {foundry && stuck && <Badge tone="red">Waiting {fmtDays(days)}</Badge>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Requester: reply loop (docs/design/08-reply.png) */}
          {isOwner && r.status === "needs_details" && (
            <section className="card border-2 border-tone-pink-bg" aria-labelledby="reply-h">
              <h2 id="reply-h" className="section-title">Reply to the AI Foundry</h2>
              <p className="mt-1 text-sm font-semibold text-tone-pink-fg">Waiting for your reply for {fmtDays(days)}</p>
              {question && (
                <blockquote className="mt-4 rounded-xl bg-canvas p-4 text-body">
                  <p>{question.body}</p>
                  <footer className="mt-2 text-sm text-muted">
                    {question.author_name ?? "AI Foundry"} · {fmtDate(question.created_at)}
                  </footer>
                </blockquote>
              )}
              <form action={replyToRequest} className="mt-4 space-y-4">
                <input type="hidden" name="request_id" value={r.id} />
                <div>
                  <label htmlFor="body" className="label">Your reply</label>
                  <span id="body-hint" className="hint">Your request keeps the same reference ({r.reference}) and goes back to the review queue.</span>
                  <textarea id="body" name="body" rows={4} required minLength={2} maxLength={2000} aria-describedby="body-hint" className="input" />
                </div>
                <button className="btn">Send reply</button>
              </form>
            </section>
          )}

          <Decisions detail={detail} stageLabel={stageLabel} />

          <section className="card" aria-labelledby="overview-h">
            <h2 id="overview-h" className="section-title mb-4">Request overview</h2>
            <p className="whitespace-pre-line text-body">{r.description}</p>
            <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <Fact label="Students’ Union team" value={r.business_area} />
              <Fact label="Sent in" value={`${fmtDate(r.created_at)} · ${SOURCE_LABELS[r.source]}`} />
              <Fact label="How often" value={frequencyLabel(r.frequency)} />
              <Fact label="People who do it" value={r.people_count ?? "—"} />
              <Fact label="Time each time" value={fmtMinutes(r.minutes_each)} />
              {foundry && (
                <Fact label="Rough time spent today" value={currentHoursPerYear(r) != null ? `${fmtNumber(currentHoursPerYear(r)!)} hours a year` : "—"} />
              )}
              <Fact label="Tools or spreadsheets used" value={r.tools_used ?? "—"} />
              <Fact label="Personal data" value={YES_NO_UNSURE[r.personal_data]} />
              <Fact label="Financial data" value={YES_NO_UNSURE[r.financial_data]} />
              <Fact label="Business owner" value={r.business_owner ? `${r.business_owner}${r.business_owner_tested ? " (testing confirmed)" : ""}` : "Not named yet"} />
              {r.urgency && <Fact label="Deadline or urgency" value={r.urgency} />}
              {r.attachment_name && <Fact label="Attachment (prototype: name only)" value={r.attachment_name} />}
              {foundry && <Fact label="Category" value={categoryLabel(r.category)} />}
              {foundry && <Fact label="Engineer" value={r.engineer_name ?? "Not allocated"} />}
            </dl>
          </section>

          {detail.messages.length > 0 && (
            <section className="card" aria-labelledby="msgs-h">
              <h2 id="msgs-h" className="section-title mb-4">Questions and replies</h2>
              <ul className="space-y-3">
                {detail.messages.map((m) => (
                  <li key={m.id} className={`rounded-xl p-4 ${m.kind === "question" ? "bg-lilac" : "ml-6 bg-canvas"}`}>
                    <p className="text-sm font-semibold text-ink">
                      {m.kind === "question" ? "Question from " : "Reply from "}
                      {m.author_name ?? "someone"} · <span className="font-normal text-muted">{fmtDateTime(m.created_at)}</span>
                    </p>
                    <p className="mt-1 whitespace-pre-line">{m.body}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Foundry: assessment and scoring (§5) */}
          {foundry && (
            <section className="card" aria-labelledby="assess-h">
              <h2 id="assess-h" className="section-title">Assessment and score</h2>
              <p className="mb-5 mt-1 text-sm text-muted">
                The score supports a person’s decision; it never makes it. Requesters do not see scores.
              </p>
              {pm && (["submitted", "needs_details", "assessing", "deferred"] as Status[]).includes(r.status) ? (
                <AssessmentForm
                  requestId={r.id}
                  criteria={settings.criteria}
                  bands={settings.bands}
                  categories={settings.categories}
                  engineers={engineers}
                  score={detail.score}
                  defaults={{ category: r.category, business_owner: r.business_owner, sensitive: r.sensitive, engineer_id: r.engineer_id }}
                />
              ) : detail.score ? (
                <ScoreSummary detail={detail} criteria={settings.criteria} bandLabel={band?.label ?? "—"} />
              ) : (
                <p className="text-muted">Not scored yet.</p>
              )}
            </section>
          )}

          {/* Foundry: decision panel (PM only) */}
          {pm && allowedDecisions.length > 0 && (
            <section className="card" aria-labelledby="decide-h">
              <h2 id="decide-h" className="section-title">
                {DELIVERY_STATUSES.includes(r.status) ? "Pause or stop this work" : "Record a decision"}
              </h2>
              <p className="mb-5 mt-1 text-sm text-muted">
                Every decision is recorded with its reason, who made it and when, and the requester is told.
              </p>
              <DecisionForm
                requestId={r.id}
                allowed={allowedDecisions}
                originals={originals.map((o) => ({ id: o.id, reference: o.reference, title: o.title }))}
                teams={REDIRECT_TEAMS}
                warning={!detail.score?.simpler_answer_checked ? "Save the assessment with the “simpler answer” check before accepting." : null}
              />
            </section>
          )}

          {/* Delivery: gates and stage moves (rules 4–6) */}
          {(canDeliver || pm) && (DELIVERY_STATUSES.includes(r.status) || moves.length > 0) && r.status !== "closed" && (
            <section className="card" aria-labelledby="deliver-h">
              <h2 id="deliver-h" className="section-title">{DELIVERY_STATUSES.includes(r.status) ? "Delivery" : "Next step"}</h2>
              {DELIVERY_STATUSES.includes(r.status) && (
                <form action={saveDelivery} className="mt-4 space-y-4 rounded-xl border border-line p-4">
                  <input type="hidden" name="request_id" value={r.id} />
                  <h3 className="font-semibold text-ink">Before work starts and before go-live</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="d-owner" className="label">Business owner</label>
                      <input id="d-owner" name="business_owner" defaultValue={r.business_owner ?? ""} maxLength={120} className="input" />
                    </div>
                    {pm && (
                      <div>
                        <label htmlFor="d-engineer" className="label">Engineer</label>
                        <select id="d-engineer" name="engineer_id" defaultValue={r.engineer_id ?? ""} className="input">
                          <option value="">Not allocated</option>
                          {engineers.map((e) => (
                            <option key={e.id} value={e.id}>{e.full_name}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                  <label className="flex items-start gap-3">
                    <input type="checkbox" name="business_owner_tested" defaultChecked={r.business_owner_tested} className="mt-0.5 h-5 w-5 accent-[#3a2163]" />
                    <span>
                      <span className="font-semibold text-ink">The business owner has tested it and confirmed it works</span>
                      <span className="block text-sm text-muted">Needed before Live</span>
                    </span>
                  </label>
                  <label className="flex items-start gap-3">
                    <input type="checkbox" name="dpia_completed" defaultChecked={r.dpia_completed} className="mt-0.5 h-5 w-5 accent-[#3a2163]" />
                    <span>
                      <span className="font-semibold text-ink">DPIA completed</span>
                      <span className="block text-sm text-muted">
                        {needsDpia(r)
                          ? "Needed before work starts: this request involves personal or financial data (or nobody is sure yet)."
                          : "Not needed: no personal or financial data."}
                      </span>
                    </span>
                  </label>
                  <button className="btn-secondary">Save delivery details</button>
                </form>
              )}

              {moves.length > 0 && (
                <form action={moveRequest} className="mt-4 space-y-4">
                  <input type="hidden" name="request_id" value={r.id} />
                  <div>
                    <label htmlFor="m-note" className="label">Note for the requester (optional)</label>
                    <span id="m-note-hint" className="hint">Shown on their timeline with the new stage</span>
                    <input id="m-note" name="note" maxLength={2000} aria-describedby="m-note-hint" className="input" />
                  </div>
                  <ul className="flex flex-wrap gap-3">
                    {moves.map((to) => {
                      const blocked = gateError(r, to);
                      return (
                        <li key={to}>
                          <button name="to_status" value={to} className={to === "in_progress" && r.status === "business_testing" ? "btn-secondary" : to === "backlog" ? "btn-secondary" : "btn"}>
                            {to === "assessing" ? "Start assessment" : `Move to “${stageLabel(to)}”`}
                          </button>
                          {blocked && <p className="mt-1 max-w-xs text-xs text-tone-red-fg">Blocked: {blocked}</p>}
                        </li>
                      );
                    })}
                  </ul>
                </form>
              )}
            </section>
          )}

          {/* Feasibility advice and technical progress (Foundry only) */}
          {detail.notes && (
            <section className="card" aria-labelledby="notes-h">
              <h2 id="notes-h" className="section-title mb-4">Feasibility and progress notes</h2>
              {detail.notes.length === 0 ? (
                <p className="text-muted">No notes yet.</p>
              ) : (
                <ul className="space-y-3">
                  {detail.notes.map((n) => (
                    <li key={n.id} className="rounded-xl bg-canvas p-4">
                      <p className="text-sm font-semibold text-ink">
                        {n.kind === "feasibility" ? "Feasibility" : "Progress"} · {n.author_name} ·{" "}
                        <span className="font-normal text-muted">{fmtDateTime(n.created_at)}</span>
                      </p>
                      <p className="mt-1 whitespace-pre-line">{n.body}</p>
                    </li>
                  ))}
                </ul>
              )}
              <form action={addNote} className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-[180px_1fr]">
                <input type="hidden" name="request_id" value={r.id} />
                <div>
                  <label htmlFor="n-kind" className="label">Type</label>
                  <select id="n-kind" name="kind" className="input">
                    <option value="feasibility">Feasibility</option>
                    <option value="progress">Progress</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="n-body" className="label">Note</label>
                  <textarea id="n-body" name="body" rows={2} required minLength={2} maxLength={2000} className="input" />
                </div>
                <div className="sm:col-span-2">
                  <button className="btn-secondary">Add note</button>
                </div>
              </form>
            </section>
          )}

          <section className="card" aria-labelledby="benefits-h">
            <h2 id="benefits-h" className="section-title">Benefits</h2>
            <p className="mb-4 mt-1 text-sm text-muted">
              Estimated at assessment, actual once measured. The two are never added together.
              {r.status === "duplicate" && " This is a duplicate, so nothing here counts in any total."}
            </p>
            {detail.benefits.length === 0 ? (
              <p className="text-muted">No benefits recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <caption className="sr-only">Benefits recorded for {r.reference}</caption>
                  <thead>
                    <tr className="table-head">
                      <th scope="col" className="py-2 pr-3">Type</th>
                      <th scope="col" className="py-2 pr-3">Category</th>
                      <th scope="col" className="py-2 pr-3">Benefit</th>
                      <th scope="col" className="py-2 pr-3">Amount</th>
                      <th scope="col" className="py-2 pr-3">Recorded</th>
                      {pm && <th scope="col" className="py-2"><span className="sr-only">Actions</span></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {detail.benefits.map((b) => (
                      <tr key={b.id} className="border-b border-line align-top">
                        <td className="py-2.5 pr-3">
                          <Badge tone={b.benefit_type === "actual" ? "green" : "lilac"}>{b.benefit_type === "actual" ? "Actual" : "Estimated"}</Badge>
                        </td>
                        <td className="py-2.5 pr-3">{categoryLabel(b.category)}</td>
                        <td className="py-2.5 pr-3">
                          {b.description}
                          {b.baseline_method && <span className="block text-xs text-muted">Method: {b.baseline_method}</span>}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 font-semibold">
                          {b.unit === "text" ? "Described in words" : `${b.unit === "gbp_per_year" ? "£" : ""}${Number(b.amount).toLocaleString("en-GB")} ${b.unit === "gbp_per_year" ? "a year" : UNIT_LABELS[b.unit]}`}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3">{fmtDate(b.recorded_at)}</td>
                        {pm && (
                          <td className="py-2.5">
                            <form action={deleteBenefit}>
                              <input type="hidden" name="request_id" value={r.id} />
                              <input type="hidden" name="benefit_id" value={b.id} />
                              <button className="btn-quiet !min-h-9 text-tone-red-fg">Remove<span className="sr-only"> {b.description}</span></button>
                            </form>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {pm && r.status !== "duplicate" && (
              <div className="mt-6 border-t border-line pt-6">
                <h3 className="mb-4 font-semibold text-ink">Record a benefit</h3>
                <BenefitForm
                  requestId={r.id}
                  categories={settings.categories}
                  defaultType={(["live", "measuring", "closed"] as Status[]).includes(r.status) ? "actual" : "estimated"}
                  gbpPerHour={settings.gbp_per_hour}
                  task={{ frequency: r.frequency, people: r.people_count, minutes: r.minutes_each }}
                />
              </div>
            )}
          </section>
        </div>

        {/* Right column: progress */}
        <aside className="space-y-6">
          <section className="card" aria-labelledby="progress-h">
            <h2 id="progress-h" className="section-title mb-3">Request progress</h2>
            <StatusBadge status={r.status} />
            <p className="mt-3 text-body">{settings.stages[r.status].help}</p>
            <p className="mt-2 text-sm text-muted">In this stage for {fmtDays(days)}.</p>
            <div className="mt-6">
              <Timeline
                items={detail.history.map((h, i) => ({
                  key: h.id,
                  title: h.from_status === null ? `Submitted by ${h.changed_by_name ?? r.requester_name ?? "requester"}` : stageLabel(h.to_status),
                  when: `${fmtDate(h.changed_at)}${h.from_status !== null && h.changed_by_name ? ` · ${h.changed_by_name}` : ""}`,
                  detail: h.from_status !== null && h.note ? h.note : undefined,
                  current: i === detail.history.length - 1,
                }))}
              />
            </div>
          </section>

          {foundry && (
            <section className="card" aria-labelledby="facts-h">
              <h2 id="facts-h" className="section-title mb-3">At a glance</h2>
              <dl className="space-y-3">
                <Fact label="Priority" value={band ? `${band.label} (${r.weighted_total} / ${r.max_total})` : "Not scored"} />
                <Fact label="Category" value={categoryLabel(r.category)} />
                <Fact label="Engineer" value={r.engineer_name ?? "Not allocated"} />
                <Fact label="DPIA" value={needsDpia(r) ? (r.dpia_completed ? "Completed" : "Needed, not done") : "Not needed"} />
                <Fact label="Business owner tested" value={r.business_owner_tested ? "Yes" : "Not yet"} />
              </dl>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold text-ink">{value}</dd>
    </div>
  );
}

function Decisions({ detail, stageLabel }: { detail: RequestDetail; stageLabel: (s: Status) => string }) {
  const r = detail.request;
  return (
    <section className="card" aria-labelledby="decided-h">
      <h2 id="decided-h" className="section-title mb-4">What was decided and why</h2>
      {detail.decisions.length === 0 ? (
        <EmptyState icon="clipboard" title="No decision yet">
          The AI Foundry will record its decision and the reason here, and tell you when it does.
        </EmptyState>
      ) : (
        <ol className="space-y-4">
          {[...detail.decisions].reverse().map((d) => (
            <li key={d.id} className="rounded-xl border border-line p-4">
              <p className="font-semibold text-ink">
                {d.decision === "accept" ? "Accepted" : d.decision === "needs_details" ? "More details requested" : stageLabel(DECISIONS[d.decision].to)}
              </p>
              <p className="text-sm text-muted">
                {fmtDate(d.decided_at)} · decided by {d.decided_by_name ?? "the AI Foundry"}
              </p>
              {d.reason && <p className="mt-2 whitespace-pre-line text-body"><span className="font-semibold">Reason: </span>{d.reason}</p>}
            </li>
          ))}
        </ol>
      )}
      {r.status === "duplicate" && detail.original && (
        <p className="mt-4 rounded-xl bg-lilac p-4">
          Follow the original request instead:{" "}
          <Link href={`/requests/${detail.original.id}`} className="link">{detail.original.reference} · {detail.original.title}</Link>
          <span className="block text-sm text-muted">If you cannot open it, it belongs to someone else; you will still hear when it is delivered.</span>
        </p>
      )}
      {r.status === "redirected" && r.redirected_to && (
        <p className="mt-4 rounded-xl bg-lilac p-4">Passed to: <strong>{r.redirected_to}</strong>, quoting {r.reference}.</p>
      )}
      {r.status === "deferred" && r.deferred_until && (
        <p className="mt-4 rounded-xl bg-lilac p-4">The AI Foundry will look at this again on <strong>{fmtDate(r.deferred_until)}</strong>.</p>
      )}
    </section>
  );
}

function ScoreSummary({ detail, criteria, bandLabel }: { detail: RequestDetail; criteria: { key: string; label: string; weight: number }[]; bandLabel: string }) {
  const s = detail.score!;
  return (
    <div className="space-y-4">
      <ul className="grid gap-2 sm:grid-cols-5">
        {criteria.map((c) => (
          <li key={c.key} className="rounded-xl bg-canvas p-3">
            <p className="text-sm text-muted">{c.label} × {c.weight}</p>
            <p className="text-xl font-bold text-ink">{s[c.key as keyof typeof s] as number} / 5</p>
          </li>
        ))}
      </ul>
      <p className="text-ink">
        Weighted total <strong>{s.weighted_total} / {s.max_total}</strong> · Priority <strong>{bandLabel}</strong> · scored {fmtDate(s.scored_at)}
        {s.scored_by_name ? ` by ${s.scored_by_name}` : ""}
      </p>
      <p><span className="font-semibold">Simpler answer checked: </span>{s.simpler_answer_checked ? `Yes. ${s.simpler_answer_note ?? ""}` : "No"}</p>
      {s.rationale && <p><span className="font-semibold">Rationale: </span>{s.rationale}</p>}
    </div>
  );
}
