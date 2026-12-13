import Link from "next/link";
import Badge from "@/components/Badge";
import { PairBars } from "@/components/Charts";
import EmptyState from "@/components/EmptyState";
import Icon from "@/components/Icon";
import PageHeader from "@/components/PageHeader";
import { getSettings, requireRole } from "@/lib/auth";
import { byCategory, byTeam, headline, textOnlyCount } from "@/lib/dashboard";
import { getRepo } from "@/lib/data";
import { fmtDate, fmtGbp, fmtHours } from "@/lib/format";
import { FOUNDRY_ROLES } from "@/lib/types";

// Benefits (REQUIREMENTS.md §6–§7): rolling totals to date, estimated and
// actual kept apart, duplicates excluded, £ conversion shows its assumption.
export default async function BenefitsPage() {
  await requireRole(FOUNDRY_ROLES);
  const repo = await getRepo();
  const settings = await getSettings();
  const [totals, teamTotals, rows] = await Promise.all([repo.benefitTotals(), repo.benefitTotalsByTeam(), repo.benefitRows()]);
  const h = headline(totals, settings.gbp_per_hour);
  const catLabel = (k: string) => settings.categories.find((c) => c.key === k)?.label ?? k;
  const textRows = rows.filter((b) => b.unit === "text" && b.request_status !== "duplicate");

  return (
    <div className="space-y-8">
      <PageHeader title="Benefits" lead="Rolling totals to date across every opportunity. Estimated and actual are always shown separately.">
        <a href="/foundry/benefits/export" className="btn-secondary" download>
          <Icon name="download" className="h-4 w-4" /> Download CSV
        </a>
      </PageHeader>

      <section aria-labelledby="totals-h">
        <h2 id="totals-h" className="sr-only">Totals</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <TotalCard
            title="Estimated (not yet proven)"
            tone="lilac"
            hours={h.estHours}
            gbp={h.estGbp}
            converted={h.estHoursGbp}
            rate={settings.gbp_per_hour}
          />
          <TotalCard title="Actual (measured after go-live)" tone="green" hours={h.actHours} gbp={h.actGbp} converted={h.actHoursGbp} rate={settings.gbp_per_hour} />
        </div>
        <p className="mt-3 text-sm text-muted">
          Benefits recorded on duplicate requests count for nothing. {textOnlyCount(totals)} benefits are described in words only:
          they are listed below but never added into a total.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card" aria-labelledby="cat-h">
          <h2 id="cat-h" className="section-title mb-4">Hours a year by category</h2>
          <PairBars label="Hours a year by category, estimated and actual" rows={byCategory(totals, settings, "hours_per_year")} format={fmtHours} />
          <h3 className="mb-3 mt-8 font-semibold text-ink">£ a year by category</h3>
          {byCategory(totals, settings, "gbp_per_year").length ? (
            <PairBars label="Pounds a year by category, estimated and actual" rows={byCategory(totals, settings, "gbp_per_year")} format={fmtGbp} />
          ) : (
            <p className="text-muted">No £ benefits yet.</p>
          )}
        </section>
        <section className="card" aria-labelledby="team-h">
          <h2 id="team-h" className="section-title mb-4">Hours a year by Students’ Union team</h2>
          <PairBars label="Hours a year by team, estimated and actual" rows={byTeam(teamTotals, "hours_per_year")} format={fmtHours} />
        </section>
      </div>

      <section className="card" aria-labelledby="list-h">
        <h2 id="list-h" className="section-title mb-1">Every benefit recorded</h2>
        <p className="mb-4 text-sm text-muted">Each benefit belongs to exactly one opportunity. Confidential requests are only listed for people allowed to open them.</p>
        {rows.length === 0 ? (
          <EmptyState icon="chart" title="No benefits recorded yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">All benefits</caption>
              <thead>
                <tr className="table-head">
                  <th scope="col" className="py-2 pr-3">Opportunity</th>
                  <th scope="col" className="py-2 pr-3">Type</th>
                  <th scope="col" className="py-2 pr-3">Category</th>
                  <th scope="col" className="py-2 pr-3">Benefit</th>
                  <th scope="col" className="py-2 pr-3">Amount</th>
                  <th scope="col" className="py-2">Recorded</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b.id} className={`border-b border-line align-top ${b.request_status === "duplicate" ? "text-muted line-through" : ""}`}>
                    <td className="py-2.5 pr-3">
                      <Link href={`/requests/${b.request_id}`} className="link no-underline">{b.reference}</Link>
                      <span className="block">{b.title}</span>
                      {b.request_status === "duplicate" && <span className="block no-underline"><Badge tone="grey">Duplicate: not counted</Badge></span>}
                    </td>
                    <td className="py-2.5 pr-3"><Badge tone={b.benefit_type === "actual" ? "green" : "lilac"}>{b.benefit_type === "actual" ? "Actual" : "Estimated"}</Badge></td>
                    <td className="py-2.5 pr-3">{catLabel(b.category)}</td>
                    <td className="py-2.5 pr-3">
                      {b.description}
                      {b.baseline_method && <span className="block text-xs text-muted">Method: {b.baseline_method}</span>}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 font-semibold">
                      {b.unit === "text" ? "In words" : b.unit === "gbp_per_year" ? `${fmtGbp(Number(b.amount))} a year` : `${fmtHours(Number(b.amount))} a year`}
                    </td>
                    <td className="whitespace-nowrap py-2.5">{fmtDate(b.recorded_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {textRows.length > 0 && <p className="mt-3 text-sm text-muted">{textRows.length} of these are described in words.</p>}
      </section>
    </div>
  );
}

function TotalCard({ title, tone, hours, gbp, converted, rate }: { title: string; tone: "lilac" | "green"; hours: number; gbp: number; converted: number; rate: number }) {
  return (
    <div className={`card ${tone === "green" ? "border-[#a9dcc3]" : "border-lilac-strong"}`}>
      <h3 className="font-semibold text-ink">
        <Badge tone={tone}>{tone === "green" ? "Actual" : "Estimated"}</Badge> <span className="ml-1">{title}</span>
      </h3>
      <dl className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <dt className="text-sm text-muted">Staff time saved</dt>
          <dd className="text-3xl font-bold text-ink">{fmtHours(hours)}<span className="text-base font-normal text-muted"> a year</span></dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Money saved or earned</dt>
          <dd className="text-3xl font-bold text-ink">{fmtGbp(gbp)}<span className="text-base font-normal text-muted"> a year</span></dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-muted">
        Time saved is worth about <strong className="text-ink">{fmtGbp(converted)}</strong> a year, assuming £{rate} per staff hour
        (an assumption set in Settings, kept separate from the £ figure above).
      </p>
    </div>
  );
}
