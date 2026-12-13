// Figures for the Foundry dashboard, benefits page and governance summary.
import { DELIVERED_STATUSES, IN_PROGRESS_STATUSES, OUTCOME_STATUSES, PIPELINE_ORDER, type Status } from "@/lib/status";
import type { BenefitTeamTotal, BenefitTotal, OverviewRow, Settings } from "@/lib/types";
import { daysSince, isStuck, sumTotals } from "@/lib/workflow";

export function stageCounts(rows: OverviewRow[], settings: Settings) {
  const order: Status[] = [...PIPELINE_ORDER, ...OUTCOME_STATUSES];
  return order.map((s) => ({ key: s, label: settings.stages[s].label, value: rows.filter((r) => r.status === s).length }));
}

export function stuckRows(rows: OverviewRow[], settings: Settings) {
  return rows
    .filter((r) => isStuck(r, settings.waiting_threshold_days))
    .map((r) => ({ ...r, days: daysSince(r.status_changed_at) }))
    .sort((a, b) => b.days - a.days);
}

export function groupCounts(rows: OverviewRow[]) {
  const n = (s: Status[]) => rows.filter((r) => s.includes(r.status)).length;
  return {
    total: rows.length,
    review: n(["submitted", "needs_details", "assessing"]),
    building: n(IN_PROGRESS_STATUSES),
    delivered: n(DELIVERED_STATUSES),
    closedNoBuild: n(OUTCOME_STATUSES),
  };
}

/** Headline benefit totals; estimated and actual are always separate. */
export function headline(totals: { benefit_type: string; unit: string; total: number | null }[], gbpPerHour: number) {
  const estHours = sumTotals(totals, "estimated", "hours_per_year");
  const actHours = sumTotals(totals, "actual", "hours_per_year");
  const estGbp = sumTotals(totals, "estimated", "gbp_per_year");
  const actGbp = sumTotals(totals, "actual", "gbp_per_year");
  return {
    estHours, actHours, estGbp, actGbp,
    // Hours converted at the £-per-hour assumption, shown separately from £ benefits.
    estHoursGbp: estHours * gbpPerHour,
    actHoursGbp: actHours * gbpPerHour,
  };
}

export function byCategory(totals: BenefitTotal[], settings: Settings, unit: "hours_per_year" | "gbp_per_year") {
  return settings.categories
    .map((c) => {
      const pick = (type: "estimated" | "actual") =>
        totals.filter((t) => t.category === c.key && t.unit === unit && t.benefit_type === type).reduce((a, t) => a + Number(t.total ?? 0), 0);
      return { key: c.key, label: c.label, estimated: pick("estimated"), actual: pick("actual") };
    })
    .filter((r) => r.estimated || r.actual);
}

export function byTeam(totals: BenefitTeamTotal[], unit: "hours_per_year" | "gbp_per_year") {
  const teams = [...new Set(totals.map((t) => t.su_team))].sort();
  return teams
    .map((team) => {
      const pick = (type: "estimated" | "actual") =>
        totals.filter((t) => t.su_team === team && t.unit === unit && t.benefit_type === type).reduce((a, t) => a + Number(t.total ?? 0), 0);
      return { key: team, label: team, estimated: pick("estimated"), actual: pick("actual") };
    })
    .filter((r) => r.estimated || r.actual);
}

export const textOnlyCount = (totals: BenefitTotal[]) =>
  totals.filter((t) => t.unit === "text").reduce((a, t) => a + t.entries, 0);
