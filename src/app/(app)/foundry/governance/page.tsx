import Link from "next/link";
import Badge from "@/components/Badge";
import OverviewTile from "@/components/OverviewTile";
import PageHeader from "@/components/PageHeader";
import { getSettings, requireRole } from "@/lib/auth";
import { groupCounts, headline, stuckRows } from "@/lib/dashboard";
import { getRepo } from "@/lib/data";
import { fmtGbp, fmtHours } from "@/lib/format";
import { ACTIVE_STATUSES, STATUS_TONE } from "@/lib/status";
import { FOUNDRY_ROLES } from "@/lib/types";

// Governance summary (REQUIREMENTS.md §7): one screen, readable in about a
// minute. Read-only for the Finance and Infrastructure Panel.
export default async function GovernancePage() {
  await requireRole(FOUNDRY_ROLES);
  const repo = await getRepo();
  const settings = await getSettings();
  const [rows, totals] = await Promise.all([repo.overview(), repo.benefitTotals()]);
  const g = groupCounts(rows);
  const h = headline(totals, settings.gbp_per_hour);
  const stuck = stuckRows(rows, settings);
  const top = rows
    .filter((r) => ACTIVE_STATUSES.includes(r.status) && r.weighted_total != null)
    .sort((a, b) => Number(b.weighted_total) - Number(a.weighted_total))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Governance summary"
        lead={`AI Foundry pipeline and benefits to ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. Students’ Union pilot, test data.`}
      >
        <a href="/foundry/benefits/export" className="btn-secondary" download>Download benefits CSV</a>
      </PageHeader>

      <section aria-labelledby="pipe-h">
        <h2 id="pipe-h" className="section-title mb-3">Pipeline</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <OverviewTile value={g.total} label="Opportunities in total" icon="inbox" tone="white" />
          <OverviewTile value={g.review} label="Being reviewed" icon="clipboard" tone="yellow" />
          <OverviewTile value={g.building} label="Accepted or being built" icon="tool" tone="purple" />
          <OverviewTile value={g.delivered} label="Delivered" icon="check" tone="lilac" />
          <OverviewTile value={g.closedNoBuild} label="Closed without a build" icon="alert" tone="white" note="declined, deferred, duplicate, redirected or advice" />
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2" aria-labelledby="ben-h">
        <h2 id="ben-h" className="sr-only">Benefits</h2>
        <div className="card">
          <p className="font-semibold text-ink"><Badge tone="green">Actual</Badge> Benefits measured so far</p>
          <p className="mt-3 text-3xl font-bold text-ink">{fmtHours(h.actHours)} <span className="text-base font-normal text-muted">a year</span></p>
          <p className="text-xl font-bold text-ink">{fmtGbp(h.actGbp)} <span className="text-base font-normal text-muted">a year</span></p>
          <p className="mt-2 text-sm text-muted">Time saved ≈ {fmtGbp(h.actHoursGbp)} a year at an assumed £{settings.gbp_per_hour} per hour.</p>
        </div>
        <div className="card">
          <p className="font-semibold text-ink"><Badge tone="lilac">Estimated</Badge> Benefits expected</p>
          <p className="mt-3 text-3xl font-bold text-ink">{fmtHours(h.estHours)} <span className="text-base font-normal text-muted">a year</span></p>
          <p className="text-xl font-bold text-ink">{fmtGbp(h.estGbp)} <span className="text-base font-normal text-muted">a year</span></p>
          <p className="mt-2 text-sm text-muted">Estimates and actuals are never added together. Duplicates are excluded.</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card" aria-labelledby="top-h">
          <h2 id="top-h" className="section-title mb-3">Top priorities in the pipeline</h2>
          <ol className="space-y-3">
            {top.map((r, i) => (
              <li key={r.id} className="flex items-start justify-between gap-3">
                <span>
                  <span className="mr-2 font-bold text-muted">{i + 1}.</span>
                  {r.restricted ? <span className="font-semibold text-ink">{r.title}</span> : <Link href={`/requests/${r.id}`} className="link">{r.title}</Link>}
                  <span className="block pl-6 text-sm text-muted">{r.reference} · {r.su_team} · score {r.weighted_total}/{r.max_total}</span>
                </span>
                <Badge tone={STATUS_TONE[r.status]}>{settings.stages[r.status].label}</Badge>
              </li>
            ))}
            {top.length === 0 && <li className="text-muted">No scored opportunities in progress.</li>}
          </ol>
        </section>
        <section className="card" aria-labelledby="risk-h">
          <h2 id="risk-h" className="section-title mb-3">Needs attention</h2>
          <p className="text-body">
            <strong className="text-2xl text-ink">{stuck.length}</strong> opportunities have been in the same stage for more than {settings.waiting_threshold_days} days.
          </p>
          <ul className="mt-3 space-y-1 text-sm">
            {stuck.slice(0, 4).map((r) => (
              <li key={r.id}>{r.reference} · {settings.stages[r.status].label} · {r.days} days</li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted">Confidential requests are counted in every figure but their details are not shown here.</p>
        </section>
      </div>
    </div>
  );
}
