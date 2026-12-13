import Link from "next/link";
import Badge from "@/components/Badge";
import { CountBars, PairBars } from "@/components/Charts";
import EmptyState from "@/components/EmptyState";
import OverviewTile from "@/components/OverviewTile";
import PageHeader from "@/components/PageHeader";
import { getSettings, requireRole } from "@/lib/auth";
import { byCategory, byTeam, groupCounts, headline, stageCounts, stuckRows } from "@/lib/dashboard";
import { getRepo } from "@/lib/data";
import { fmtDate, fmtDays, fmtGbp, fmtHours } from "@/lib/format";
import { DELIVERED_STATUSES, STATUS_TONE } from "@/lib/status";

// Foundry dashboard (REQUIREMENTS.md §7): stage counts, delivered, stuck,
// estimated vs achieved benefit by category and by SU team.
export default async function FoundryDashboard() {
  await requireRole(["project_manager", "engineer"]);
  const repo = await getRepo();
  const settings = await getSettings();
  const [rows, totals, teamTotals] = await Promise.all([repo.overview(), repo.benefitTotals(), repo.benefitTotalsByTeam()]);
  const g = groupCounts(rows);
  const stuck = stuckRows(rows, settings);
  const delivered = rows.filter((r) => DELIVERED_STATUSES.includes(r.status)).sort((a, b) => b.status_changed_at.localeCompare(a.status_changed_at));
  const h = headline(totals, settings.gbp_per_hour);

  return (
    <div className="space-y-8">
      <PageHeader title="Foundry dashboard" lead="Where every opportunity is, what has been delivered, and what is waiting too long.">
        <Link href="/foundry/queue" className="btn">Open review queue</Link>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <OverviewTile value={g.review} label="Being reviewed" icon="inbox" tone="yellow" href="/foundry/queue" />
        <OverviewTile value={g.building} label="Accepted or being built" icon="tool" tone="purple" href="/foundry/pipeline?group=building" />
        <OverviewTile value={g.delivered} label="Delivered" icon="check" tone="lilac" href="/foundry/pipeline?group=delivered" />
        <OverviewTile value={stuck.length} label={`Waiting over ${settings.waiting_threshold_days} days`} icon="clock" tone="pink" href="#stuck-h" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card" aria-labelledby="stages-h">
          <h2 id="stages-h" className="section-title mb-4">Opportunities at each stage</h2>
          <CountBars label="Number of opportunities at each stage" rows={stageCounts(rows, settings)} />
        </section>

        <section className="card" aria-labelledby="stuck-h">
          <h2 id="stuck-h" className="section-title mb-1">Stuck or waiting</h2>
          <p className="mb-4 text-sm text-muted">In the same stage for more than {settings.waiting_threshold_days} days (change this in Settings).</p>
          {stuck.length === 0 ? (
            <EmptyState icon="check" title="Nothing is stuck" />
          ) : (
            <ul className="divide-y divide-line">
              {stuck.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span>
                    {r.restricted ? <span className="font-semibold text-ink">{r.title}</span> : <Link href={`/requests/${r.id}`} className="link">{r.title}</Link>}
                    <span className="block text-sm text-muted">{r.reference} · {r.su_team}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge tone={STATUS_TONE[r.status]}>{settings.stages[r.status].label}</Badge>
                    <Badge tone="red">{fmtDays(r.days)}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="benefit-h">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="benefit-h" className="section-title">Estimated against achieved benefit</h2>
            <p className="text-sm text-muted">Hours saved a year. Duplicates excluded; estimated and actual never added together.</p>
          </div>
          <Link href="/foundry/benefits" className="link text-sm">Full benefits report</Link>
        </div>
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Estimated hours a year" value={fmtHours(h.estHours)} />
          <Stat label="Actual hours a year" value={fmtHours(h.actHours)} />
          <Stat label="Estimated £ a year" value={fmtGbp(h.estGbp)} />
          <Stat label="Actual £ a year" value={fmtGbp(h.actGbp)} />
        </div>
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 font-semibold text-ink">By category</h3>
            <PairBars label="Hours a year by category" rows={byCategory(totals, settings, "hours_per_year")} format={fmtHours} />
          </div>
          <div>
            <h3 className="mb-3 font-semibold text-ink">By Students’ Union team</h3>
            <PairBars label="Hours a year by team" rows={byTeam(teamTotals, "hours_per_year")} format={fmtHours} />
          </div>
        </div>
      </section>

      <section className="card" aria-labelledby="delivered-h">
        <h2 id="delivered-h" className="section-title mb-4">Delivered</h2>
        {delivered.length === 0 ? (
          <EmptyState title="Nothing delivered yet" />
        ) : (
          <ul className="divide-y divide-line">
            {delivered.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span>
                  {r.restricted ? <span className="font-semibold">{r.title}</span> : <Link href={`/requests/${r.id}`} className="link">{r.title}</Link>}
                  <span className="block text-sm text-muted">{r.reference} · {r.su_team} · since {fmtDate(r.status_changed_at)}</span>
                </span>
                <Badge tone={STATUS_TONE[r.status]}>{settings.stages[r.status].label}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-canvas p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="text-2xl font-bold text-ink">{value}</p>
    </div>
  );
}
