import Link from "next/link";
import { sendReminders } from "@/app/actions";
import Badge from "@/components/Badge";
import EmptyState from "@/components/EmptyState";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import { getSettings, requireRole } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { fmtDate, fmtDays } from "@/lib/format";
import type { RequestListItem } from "@/lib/types";
import { daysSince, needsDpia } from "@/lib/workflow";

// Review queue (REQUIREMENTS.md §3, §5): new and replied requests, oldest first.
export default async function QueuePage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const profile = await requireRole(["project_manager", "engineer"]);
  const { error, ok } = await searchParams;
  const repo = await getRepo();
  const settings = await getSettings();
  const rows = await repo.listRequests(["submitted", "assessing", "needs_details", "deferred"]);
  const oldest = (a: RequestListItem, b: RequestListItem) => a.status_changed_at.localeCompare(b.status_changed_at);
  const toReview = rows.filter((r) => r.status === "submitted" || r.status === "assessing").sort(oldest);
  const waiting = rows.filter((r) => r.status === "needs_details").sort(oldest);
  const deferred = rows.filter((r) => r.status === "deferred").sort((a, b) => (a.deferred_until ?? "").localeCompare(b.deferred_until ?? ""));
  const pm = profile.role === "project_manager";

  return (
    <div className="space-y-8">
      <PageHeader title="Review queue" lead="Oldest first. Open a request to scope it, score it and record a decision.">
        {pm && <Link href="/foundry/hackathon" className="btn-secondary">Add hackathon ideas</Link>}
      </PageHeader>
      <Notice error={error} ok={ok} />

      <QueueTable caption="To review" rows={toReview} threshold={settings.waiting_threshold_days} empty="Nothing new to review." />

      <section aria-labelledby="waiting-h">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="waiting-h" className="section-title">Waiting for the requester</h2>
            <p className="text-sm text-muted">Flagged after {settings.waiting_threshold_days} days so nothing stalls silently.</p>
          </div>
          {pm && (
            <form action={sendReminders}>
              <button className="btn-secondary">Send reminders to anyone waiting too long</button>
            </form>
          )}
        </div>
        <QueueTable caption="Waiting for the requester" rows={waiting} threshold={settings.waiting_threshold_days} empty="Nobody owes us a reply." hideCaption />
      </section>

      <QueueTable caption="Deferred" rows={deferred} threshold={settings.waiting_threshold_days} empty="Nothing deferred." showReview />
    </div>
  );
}

function QueueTable({
  caption, rows, threshold, empty, hideCaption, showReview,
}: { caption: string; rows: RequestListItem[]; threshold: number; empty: string; hideCaption?: boolean; showReview?: boolean }) {
  return (
    <section className="card p-0" aria-label={caption}>
      {!hideCaption && <h2 className="section-title px-6 pt-6">{caption} <span className="text-base font-normal text-muted">({rows.length})</span></h2>}
      {rows.length === 0 ? (
        <div className="p-6"><EmptyState title={empty} /></div>
      ) : (
        <div className="overflow-x-auto p-6 pt-4">
          <table className="w-full text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="table-head">
                <th scope="col" className="py-2 pr-3">Request</th>
                <th scope="col" className="py-2 pr-3">SU team</th>
                <th scope="col" className="py-2 pr-3">Status</th>
                <th scope="col" className="py-2 pr-3">{showReview ? "Review on" : "Waiting"}</th>
                <th scope="col" className="py-2">Flags</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const days = daysSince(r.status_changed_at);
                const replied = r.status === "submitted" && new Date(r.status_changed_at).getTime() - new Date(r.created_at).getTime() > 1000; // "submitted" is only re-entered by a reply
                return (
                  <tr key={r.id} className="border-b border-line align-top last:border-b-0">
                    <td className="py-3 pr-3">
                      <Link href={`/requests/${r.id}`} className="link">{r.title}</Link>
                      <span className="block text-muted">{r.reference} · {r.requester_name} · sent {fmtDate(r.created_at)}</span>
                    </td>
                    <td className="py-3 pr-3">{r.business_area}</td>
                    <td className="py-3 pr-3"><StatusBadge status={r.status} /></td>
                    <td className="whitespace-nowrap py-3 pr-3">
                      {showReview ? fmtDate(r.deferred_until) : (
                        <span className={days > threshold ? "font-bold text-tone-red-fg" : ""}>
                          {fmtDays(days)}{days > threshold && <span> (over {threshold})</span>}
                        </span>
                      )}
                    </td>
                    <td className="py-3">
                      <span className="flex flex-wrap gap-1.5">
                        {replied && <Badge tone="blue">Replied</Badge>}
                        {r.sensitive && <Badge tone="purple">Confidential</Badge>}
                        {r.personal_data === "yes" && <Badge tone="pink">Personal data</Badge>}
                        {r.personal_data === "not_sure" && <Badge tone="pink">Personal data: not sure</Badge>}
                        {r.financial_data === "yes" && <Badge tone="yellow">Financial data</Badge>}
                        {r.financial_data === "not_sure" && <Badge tone="yellow">Financial: not sure</Badge>}
                        {r.source === "hackathon" && <Badge tone="blue">Hackathon</Badge>}
                        {!needsDpia(r) && !r.sensitive && r.source !== "hackathon" && !replied && <span className="text-muted">—</span>}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
