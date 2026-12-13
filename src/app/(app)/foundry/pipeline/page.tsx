import Link from "next/link";
import Badge from "@/components/Badge";
import EmptyState from "@/components/EmptyState";
import PageHeader from "@/components/PageHeader";
import { getSettings, requireRole } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { fmtDays } from "@/lib/format";
import { DELIVERED_STATUSES, IN_PROGRESS_STATUSES, OUTCOME_STATUSES, PIPELINE_ORDER, STATUS_TONE, isStatus, type Status } from "@/lib/status";
import { FOUNDRY_ROLES, SU_TEAMS } from "@/lib/types";
import { daysSince, isStuck } from "@/lib/workflow";

const GROUPS: Record<string, { label: string; statuses: Status[] }> = {
  review: { label: "Being reviewed", statuses: ["submitted", "needs_details", "assessing"] },
  building: { label: "Accepted or being built", statuses: IN_PROGRESS_STATUSES },
  delivered: { label: "Delivered", statuses: DELIVERED_STATUSES },
  outcome: { label: "Closed without a build", statuses: OUTCOME_STATUSES },
};

// Delivery pipeline (docs/design/09-pipeline.png) with filters. Read-only
// for the panel; sensitive requests are counted but their titles hidden
// from anyone who may not open them.
export default async function PipelinePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const profile = await requireRole(FOUNDRY_ROLES);
  const sp = await searchParams;
  const settings = await getSettings();
  const rows = await (await getRepo()).overview();
  const engineers = [...new Map(rows.filter((r) => r.engineer_id).map((r) => [r.engineer_id!, r.engineer_name ?? "Engineer"])).entries()];

  const group = sp.group && sp.group in GROUPS ? sp.group : "";
  const stage = isStatus(sp.stage) ? sp.stage : "";
  const filtered = rows
    .filter((r) => !group || GROUPS[group].statuses.includes(r.status))
    .filter((r) => !stage || r.status === stage)
    .filter((r) => !sp.team || r.su_team === sp.team)
    .filter((r) => !sp.priority || (sp.priority === "none" ? !r.priority : r.priority === sp.priority))
    .filter((r) => !sp.category || r.category === sp.category)
    .filter((r) => !sp.engineer || (sp.engineer === "none" ? !r.engineer_id : r.engineer_id === sp.engineer))
    .sort((a, b) => PIPELINE_ORDER.indexOf(a.status) - PIPELINE_ORDER.indexOf(b.status) || a.status_changed_at.localeCompare(b.status_changed_at));
  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...extra }).filter(([, v]) => v) as [string, string][]);
    return `/foundry/pipeline${p.size ? `?${p}` : ""}`;
  };

  return (
    <div>
      <PageHeader
        title="Delivery pipeline"
        lead={profile.role === "panel" ? "Read-only view of every opportunity, from review through delivery." : "Track work from review through delivery. Open a request to move it on."}
      />
      <section className="card">
        <nav aria-label="Pipeline groups" className="mb-4">
          <ul className="flex flex-wrap gap-2">
            <li><Link href={qs({ group: "" })} aria-current={!group ? "true" : undefined} className={`chip ${!group ? "chip-active" : ""}`}>All ({rows.length})</Link></li>
            {Object.entries(GROUPS).map(([k, gr]) => (
              <li key={k}>
                <Link href={qs({ group: k })} aria-current={group === k ? "true" : undefined} className={`chip ${group === k ? "chip-active" : ""}`}>
                  {gr.label} ({rows.filter((r) => gr.statuses.includes(r.status)).length})
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <form method="get" className="mb-6 grid gap-3 rounded-xl bg-canvas p-4 sm:grid-cols-3 lg:grid-cols-6">
          {group && <input type="hidden" name="group" value={group} />}
          <Select id="stage" label="Stage" value={stage} options={[...PIPELINE_ORDER, ...OUTCOME_STATUSES].map((s) => [s, settings.stages[s].label])} />
          <Select id="team" label="SU team" value={sp.team ?? ""} options={SU_TEAMS.map((t) => [t, t])} />
          <Select id="priority" label="Priority" value={sp.priority ?? ""} options={[...settings.bands.map((b) => [b.key, b.label] as [string, string]), ["none", "Not scored"]]} />
          <Select id="category" label="Category" value={sp.category ?? ""} options={settings.categories.map((c) => [c.key, c.label])} />
          <Select id="engineer" label="Engineer" value={sp.engineer ?? ""} options={[...engineers, ["none", "Not allocated"] as [string, string]]} />
          <div className="flex items-end gap-2">
            <button className="btn">Filter</button>
            <Link href="/foundry/pipeline" className="btn-quiet">Clear</Link>
          </div>
        </form>

        <p className="mb-3 text-sm text-muted" aria-live="polite">{filtered.length} shown</p>
        {filtered.length === 0 ? (
          <EmptyState title="Nothing matches these filters" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Opportunities in the pipeline</caption>
              <thead>
                <tr className="table-head">
                  <th scope="col" className="py-2 pr-3">Opportunity</th>
                  <th scope="col" className="py-2 pr-3">Stage</th>
                  <th scope="col" className="py-2 pr-3">In stage</th>
                  <th scope="col" className="py-2 pr-3">Priority</th>
                  <th scope="col" className="py-2 pr-3">Category</th>
                  <th scope="col" className="py-2">Engineer</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const stuck = isStuck(r, settings.waiting_threshold_days);
                  return (
                    <tr key={r.id} className="border-b border-line align-top last:border-b-0">
                      <td className="py-3 pr-3">
                        {r.restricted ? (
                          <span className="font-semibold text-ink">{r.title}</span>
                        ) : (
                          <Link href={`/requests/${r.id}`} className="link">{r.title}</Link>
                        )}
                        <span className="block text-muted">
                          {r.reference} · {r.su_team}
                          {r.source === "hackathon" ? " · Hackathon" : ""}
                          {r.sensitive && !r.restricted ? " · Confidential" : ""}
                        </span>
                      </td>
                      <td className="py-3 pr-3"><Badge tone={STATUS_TONE[r.status]}>{settings.stages[r.status].label}</Badge></td>
                      <td className="whitespace-nowrap py-3 pr-3">
                        {fmtDays(daysSince(r.status_changed_at))}
                        {stuck && <span className="ml-1.5"><Badge tone="red">Stuck</Badge></span>}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-3">
                        {r.priority ? `${settings.bands.find((b) => b.key === r.priority)?.label} (${r.weighted_total})` : "—"}
                      </td>
                      <td className="py-3 pr-3">{settings.categories.find((c) => c.key === r.category)?.label ?? "—"}</td>
                      <td className="py-3">{r.engineer_name ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Select({ id, label, value, options }: { id: string; label: string; value: string; options: [string, string][] }) {
  return (
    <div>
      <label htmlFor={`f-${id}`} className="label">{label}</label>
      <select id={`f-${id}`} name={id} defaultValue={value} className="input">
        <option value="">All</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </div>
  );
}
