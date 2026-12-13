import EmptyState from "@/components/EmptyState";
import PageHeader from "@/components/PageHeader";
import RequestRow from "@/components/RequestRow";
import { getSettings, requireRole } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { fmtDays } from "@/lib/format";
import { DELIVERY_STATUSES } from "@/lib/status";
import { daysSince, gateError, nextMoves } from "@/lib/workflow";

// Engineer view: work allocated to me, by stage, with what blocks the next move.
export default async function MyWorkPage() {
  const profile = await requireRole(["engineer", "project_manager"]);
  const settings = await getSettings();
  const rows = (await (await getRepo()).listRequests()).filter((r) => r.engineer_id === profile.id);
  const active = rows.filter((r) => DELIVERY_STATUSES.includes(r.status) && r.status !== "closed");
  const other = rows.filter((r) => !active.includes(r));

  return (
    <div className="space-y-6">
      <PageHeader title="My work" lead="Opportunities allocated to you. Open one to add feasibility or progress notes and move it on." />
      <section className="card" aria-labelledby="active-h">
        <h2 id="active-h" className="section-title mb-2">In delivery ({active.length})</h2>
        {active.length === 0 ? (
          <EmptyState icon="tool" title="Nothing allocated to you right now" />
        ) : (
          <ul>
            {active.map((r) => {
              const next = nextMoves(r.status).find((s) => s !== "backlog" && s !== "in_progress") ?? nextMoves(r.status)[0];
              const blocked = next ? gateError(r, next) : null;
              return (
                <RequestRow
                  key={r.id}
                  id={r.id}
                  title={r.title}
                  reference={r.reference}
                  meta={`${r.business_area} · in this stage ${fmtDays(daysSince(r.status_changed_at))}`}
                  status={r.status}
                  extra={
                    next ? (
                      <span className={`mt-1 block text-sm ${blocked ? "font-semibold text-tone-red-fg" : "text-muted"}`}>
                        Next: {settings.stages[next].label}
                        {blocked ? ` · blocked: ${blocked}` : ""}
                      </span>
                    ) : undefined
                  }
                />
              );
            })}
          </ul>
        )}
      </section>
      {other.length > 0 && (
        <section className="card" aria-labelledby="other-h">
          <h2 id="other-h" className="section-title mb-2">Other allocated requests</h2>
          <ul>
            {other.map((r) => (
              <RequestRow key={r.id} id={r.id} title={r.title} reference={r.reference} meta={r.business_area} status={r.status} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
